import {
    type Bundle,
    listEndpoints,
    listProviders,
    type RunInput,
    type RunState,
    sealUnit,
} from "@shared/core";
import {
    directTransport,
    Engine,
    type ParamsResolver,
} from "@monid/connector-engine";
import { compileToOutput } from "../scripts/lib.ts";
import {
    findVariantRule,
    recommendVideoEndpoints,
    translateUnifiedVideoInput,
    type UnifiedVideoInput,
} from "./video_routing.ts";
import {
    findImageVariantRule,
    recommendImageEndpoints,
    translateUnifiedImageInput,
    type UnifiedImageInput,
} from "./image_routing.ts";
import {
    DEFAULT_OPENAI_FIT_PRICING_URL,
    DEFAULT_PRICING_SYNC_INTERVAL_SEC,
    OpenAiFitPricingCache,
} from "./pricing_sync.ts";

export interface GatewayOptions {
    authToken?: string;
    fetch?: typeof globalThis.fetch;
    pricingCache?: OpenAiFitPricingCache;
}

interface StartRequest {
    endpoint_id: string;
    run_id?: string;
    input?: RunInput;
    unified_video_input?: UnifiedVideoInput;
    unified_image_input?: UnifiedImageInput;
    credentials?: Record<string, string>;
}

interface PollRequest {
    endpoint_id: string;
    run_id?: string;
    input?: RunInput;
    unified_video_input?: UnifiedVideoInput;
    unified_image_input?: UnifiedImageInput;
    state: RunState;
    credentials?: Record<string, string>;
}

interface RecommendRequest {
    unified_video_input: UnifiedVideoInput;
    provider?: string;
    exclude_endpoints?: string[];
}

interface RecommendImageRequest {
    unified_image_input: UnifiedImageInput;
    provider?: string;
    exclude_endpoints?: string[];
}

function jsonResponse(body: unknown, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json; charset=utf-8" },
    });
}

function extractVideoUrls(output: unknown): string[] {
    if (!output || typeof output !== "object" || Array.isArray(output)) {
        return [];
    }
    const obj = output as Record<string, unknown>;
    const urls: string[] = [];
    const pushIfStr = (v: unknown) => {
        if (typeof v === "string" && v.trim() !== "" && !urls.includes(v)) {
            urls.push(v.trim());
        }
    };
    pushIfStr(obj.video_url);
    pushIfStr(obj.url);
    if (obj.content && typeof obj.content === "object") {
        pushIfStr((obj.content as Record<string, unknown>).video_url);
    }
    if (obj.output && typeof obj.output === "object") {
        pushIfStr((obj.output as Record<string, unknown>).video_url);
    }
    if (obj.data && typeof obj.data === "object") {
        pushIfStr((obj.data as Record<string, unknown>).video_url);
        pushIfStr((obj.data as Record<string, unknown>).url);
    }
    if (Array.isArray(obj.outputs)) {
        for (const item of obj.outputs) {
            if (item && typeof item === "object") {
                pushIfStr((item as Record<string, unknown>).url);
            }
        }
    }
    return urls;
}

function extractImageUrls(output: unknown): string[] {
    if (!output || typeof output !== "object" || Array.isArray(output)) {
        return [];
    }
    const obj = output as Record<string, unknown>;
    const urls: string[] = [];
    const pushIfStr = (v: unknown) => {
        if (typeof v === "string" && v.trim() !== "" && !urls.includes(v.trim())) {
            urls.push(v.trim());
        }
    };
    pushIfStr(obj.image_url);
    pushIfStr(obj.url);
    if (Array.isArray(obj.data)) {
        for (const item of obj.data) {
            if (item && typeof item === "object") {
                pushIfStr((item as Record<string, unknown>).url);
            }
        }
    }
    if (Array.isArray(obj.images)) {
        for (const item of obj.images) {
            if (typeof item === "string") {
                pushIfStr(item);
            } else if (item && typeof item === "object") {
                pushIfStr((item as Record<string, unknown>).url);
            }
        }
    }
    return urls;
}

function makeEngine(
    credentials: Record<string, string> | undefined,
    customFetch?: typeof globalThis.fetch,
): Engine {
    const resolver: ParamsResolver | undefined = credentials &&
            Object.keys(credentials).length > 0
        ? (_provider: string, fields?: readonly string[]) => {
            if (!fields || fields.length === 0) {
                return Promise.resolve({ ...credentials });
            }
            const out: Record<string, string> = {};
            for (const f of fields) {
                const v = credentials[f] ??
                    (f === "apiKey" ? credentials.api_key : undefined);
                if (v !== undefined) out[f] = v;
            }
            return Promise.resolve(out);
        }
        : undefined;

    return new Engine({
        transport: directTransport({
            ...(resolver ? { params: resolver } : {}),
            ...(customFetch ? { fetch: customFetch } : {}),
        }),
    });
}

function resolveRunInput(
    endpointId: string,
    rawInput?: RunInput,
    unifiedVideo?: UnifiedVideoInput,
    unifiedImage?: UnifiedImageInput,
): { ok: true; input: RunInput } | { ok: false; error: string } {
    if (rawInput !== undefined) {
        return { ok: true, input: rawInput };
    }
    if (unifiedVideo !== undefined) {
        const rule = findVariantRule(endpointId);
        if (!rule) {
            return {
                ok: false,
                error: `no unified video mapping rule for endpoint ${endpointId}`,
            };
        }
        const translated = translateUnifiedVideoInput(rule, unifiedVideo);
        if (!translated.ok) {
            return { ok: false, error: translated.reason };
        }
        return { ok: true, input: translated.input };
    }
    if (unifiedImage !== undefined) {
        const rule = findImageVariantRule(endpointId);
        if (!rule) {
            return {
                ok: false,
                error: `no unified image mapping rule for endpoint ${endpointId}`,
            };
        }
        const translated = translateUnifiedImageInput(rule, unifiedImage);
        if (!translated.ok) {
            return { ok: false, error: translated.reason };
        }
        return { ok: true, input: translated.input };
    }
    return {
        ok: false,
        error: "either input, unified_video_input, or unified_image_input is required",
    };
}

export function createGatewayHandler(
    bundle: Bundle,
    opts: GatewayOptions = {},
): (req: Request) => Promise<Response> {
    const expectedToken = (opts.authToken ?? "").trim();
    const doFetch = opts.fetch ?? globalThis.fetch;

    // Short-lived in-memory tickets for proxying authenticated upstream media
    // downloads (e.g. GET https://openai.fit/v1/videos/{id}/content) to LinC's
    // video.finalize uploader without exposing provider API keys or altering
    // LinC's UploadVideoFromURL pipeline.
    interface ContentTicket {
        url: string;
        apiKey: string;
        expiresAt: number;
    }
    const contentTickets = new Map<string, ContentTicket>();
    const TICKET_TTL_MS = 15 * 60 * 1000;

    function mintContentProxyUrl(
        reqUrl: URL,
        upstreamUrl: string,
        apiKey: string,
    ): string {
        const now = Date.now();
        for (const [k, v] of contentTickets.entries()) {
            if (v.expiresAt <= now) contentTickets.delete(k);
        }
        const ticket = crypto.randomUUID().replaceAll("-", "");
        contentTickets.set(ticket, {
            url: upstreamUrl,
            apiKey,
            expiresAt: now + TICKET_TTL_MS,
        });
        return `${reqUrl.origin}/v1/content/${ticket}.mp4`;
    }

    function maybeWrapAuthVideoUrls(
        reqUrl: URL,
        output: unknown,
        videoUrls: string[],
        credentials?: Record<string, string>,
    ): string[] {
        const requiresAuth = Boolean(
            output && typeof output === "object" && !Array.isArray(output) &&
                (output as Record<string, unknown>).content_requires_auth ===
                    true,
        );
        const apiKey = (credentials?.apiKey ?? credentials?.api_key ?? "")
            .trim();
        if (!requiresAuth || apiKey === "") {
            return videoUrls;
        }
        return videoUrls.map((u) => mintContentProxyUrl(reqUrl, u, apiKey));
    }

    return async (req: Request): Promise<Response> => {
        const url = new URL(req.url);
        const path = url.pathname;

        if (req.method === "GET" && path === "/healthz") {
            return jsonResponse({
                ok: true,
                providers: Object.keys(bundle.providers).length,
                endpoints: Object.keys(bundle.endpoints).length,
                ...(opts.pricingCache
                    ? { pricing: opts.pricingCache.getStatus() }
                    : {}),
            });
        }

        if (
            (req.method === "GET" || req.method === "HEAD") &&
            path.startsWith("/v1/content/")
        ) {
            const raw = path.slice("/v1/content/".length);
            const ticketId = raw.endsWith(".mp4") ? raw.slice(0, -4) : raw;
            const ticket = contentTickets.get(ticketId);
            if (!ticket || ticket.expiresAt <= Date.now()) {
                contentTickets.delete(ticketId);
                return jsonResponse(
                    { error: "content ticket not found or expired" },
                    404,
                );
            }
            const upstreamResp = await doFetch(ticket.url, {
                method: req.method,
                headers: { Authorization: `Bearer ${ticket.apiKey}` },
            });
            const headers = new Headers();
            for (
                const h of [
                    "content-type",
                    "content-length",
                    "accept-ranges",
                    "etag",
                ]
            ) {
                const v = upstreamResp.headers.get(h);
                if (v) headers.set(h, v);
            }
            return new Response(
                req.method === "HEAD" ? null : upstreamResp.body,
                { status: upstreamResp.status, headers },
            );
        }

        if (expectedToken !== "") {
            const auth = req.headers.get("authorization") ?? "";
            if (auth !== `Bearer ${expectedToken}`) {
                return jsonResponse({ error: "unauthorized" }, 401);
            }
        }

        if (req.method === "GET" && path === "/catalog") {
            const provider = url.searchParams.get("provider") ?? undefined;
            const category = url.searchParams.get("category") ?? undefined;
            return jsonResponse({
                providers: listProviders(bundle),
                endpoints: listEndpoints(bundle, { provider, category }),
            });
        }

        if (req.method === "POST" && path === "/v1/video/recommend") {
            let payload: RecommendRequest;
            try {
                payload = await req.json() as RecommendRequest;
            } catch {
                return jsonResponse({ error: "invalid JSON body" }, 400);
            }
            if (!payload.unified_video_input) {
                return jsonResponse(
                    { error: "unified_video_input is required" },
                    400,
                );
            }
            const res = await recommendVideoEndpoints(
                bundle,
                payload.unified_video_input,
                {
                    provider: payload.provider,
                    excludeEndpoints: payload.exclude_endpoints,
                    pricingProvider: opts.pricingCache,
                },
            );
            return jsonResponse(res);
        }

        if (req.method === "POST" && path === "/v1/image/recommend") {
            let payload: RecommendImageRequest;
            try {
                payload = await req.json() as RecommendImageRequest;
            } catch {
                return jsonResponse({ error: "invalid JSON body" }, 400);
            }
            if (!payload.unified_image_input) {
                return jsonResponse(
                    { error: "unified_image_input is required" },
                    400,
                );
            }
            const res = await recommendImageEndpoints(
                bundle,
                payload.unified_image_input,
                {
                    provider: payload.provider,
                    excludeEndpoints: payload.exclude_endpoints,
                    pricingProvider: opts.pricingCache,
                },
            );
            return jsonResponse(res);
        }

        if (req.method === "POST" && path === "/v1/endpoints/start") {
            let payload: StartRequest;
            try {
                payload = await req.json() as StartRequest;
            } catch {
                return jsonResponse({ error: "invalid JSON body" }, 400);
            }
            if (!payload.endpoint_id || !(payload.endpoint_id in bundle.endpoints)) {
                return jsonResponse(
                    { error: `unknown endpoint_id: ${payload.endpoint_id ?? ""}` },
                    400,
                );
            }
            const resolved = resolveRunInput(
                payload.endpoint_id,
                payload.input,
                payload.unified_video_input,
                payload.unified_image_input,
            );
            if (!resolved.ok) {
                return jsonResponse({ error: resolved.error }, 400);
            }
            try {
                const engine = makeEngine(payload.credentials, opts.fetch);
                const loaded = await engine.load(
                    sealUnit(bundle, payload.endpoint_id),
                );
                const handle = payload.run_id
                    ? { runId: payload.run_id }
                    : undefined;
                const result = await loaded.start(resolved.input, handle);
                if (result.kind === "RUNNING") {
                    return jsonResponse({
                        status: "running",
                        endpoint_id: payload.endpoint_id,
                        state: result.state,
                        native_input: resolved.input,
                    });
                }
                const videoUrls = extractVideoUrls(result.output);
                const imageUrls = extractImageUrls(result.output);
                return jsonResponse({
                    status: result.isProviderError ? "failed" : "succeeded",
                    endpoint_id: payload.endpoint_id,
                    http_status: result.httpStatus,
                    is_provider_error: result.isProviderError,
                    video_urls: videoUrls,
                    image_urls: imageUrls,
                    output: result.output,
                    usage: result.usage,
                    native_input: resolved.input,
                });
            } catch (err) {
                const retriable =
                    (err as { retriable?: boolean })?.retriable !== false;
                return jsonResponse(
                    {
                        error: err instanceof Error ? err.message : String(err),
                        retriable,
                    },
                    retriable ? 503 : 500,
                );
            }
        }

        if (req.method === "POST" && path === "/v1/endpoints/poll") {
            let payload: PollRequest;
            try {
                payload = await req.json() as PollRequest;
            } catch {
                return jsonResponse({ error: "invalid JSON body" }, 400);
            }
            if (!payload.endpoint_id || !(payload.endpoint_id in bundle.endpoints)) {
                return jsonResponse(
                    { error: `unknown endpoint_id: ${payload.endpoint_id ?? ""}` },
                    400,
                );
            }
            if (!payload.state) {
                return jsonResponse({ error: "state is required" }, 400);
            }
            const resolved = resolveRunInput(
                payload.endpoint_id,
                payload.input,
                payload.unified_video_input,
                payload.unified_image_input,
            );
            if (!resolved.ok) {
                return jsonResponse({ error: resolved.error }, 400);
            }
            try {
                const engine = makeEngine(payload.credentials, opts.fetch);
                const loaded = await engine.load(
                    sealUnit(bundle, payload.endpoint_id),
                );
                const handle = payload.run_id
                    ? { runId: payload.run_id }
                    : undefined;
                const result = await loaded.poll(
                    resolved.input,
                    payload.state,
                    handle,
                );
                if (result.kind === "RUNNING") {
                    return jsonResponse({
                        status: "running",
                        endpoint_id: payload.endpoint_id,
                        state: result.state,
                    });
                }
                const videoUrls = maybeWrapAuthVideoUrls(
                    url,
                    result.output,
                    extractVideoUrls(result.output),
                    payload.credentials,
                );
                const imageUrls = extractImageUrls(result.output);
                return jsonResponse({
                    status: result.isProviderError ? "failed" : "succeeded",
                    endpoint_id: payload.endpoint_id,
                    http_status: result.httpStatus,
                    is_provider_error: result.isProviderError,
                    video_urls: videoUrls,
                    image_urls: imageUrls,
                    output: result.output,
                    usage: result.usage,
                });
            } catch (err) {
                const retriable =
                    (err as { retriable?: boolean })?.retriable !== false;
                return jsonResponse(
                    {
                        error: err instanceof Error ? err.message : String(err),
                        retriable,
                    },
                    retriable ? 503 : 500,
                );
            }
        }

        return jsonResponse({ error: "not found" }, 404);
    };
}

if (import.meta.main) {
    const port = Number(Deno.env.get("MONID_PORT") ?? "8787");
    const host = Deno.env.get("MONID_HOST") ?? "127.0.0.1";
    const authToken = Deno.env.get("MONID_AUTH_TOKEN") ?? "";
    const pricingEnabledRaw =
        (Deno.env.get("MONID_PRICING_SYNC_ENABLED") ?? "true").trim()
            .toLowerCase();
    const pricingEnabled = pricingEnabledRaw !== "0" &&
        pricingEnabledRaw !== "false";

    const { bundle } = await compileToOutput();

    let pricingCache: OpenAiFitPricingCache | undefined;
    if (pricingEnabled) {
        const url = Deno.env.get("MONID_PRICING_SYNC_URL") ??
            DEFAULT_OPENAI_FIT_PRICING_URL;
        const intervalRaw = Number(
            Deno.env.get("MONID_PRICING_SYNC_INTERVAL_SEC") ??
                String(DEFAULT_PRICING_SYNC_INTERVAL_SEC),
        );
        const intervalSec = Number.isFinite(intervalRaw) && intervalRaw > 0
            ? intervalRaw
            : DEFAULT_PRICING_SYNC_INTERVAL_SEC;
        pricingCache = new OpenAiFitPricingCache({ url, intervalSec });
        await pricingCache.startAutoRefresh();
        const st = pricingCache.getStatus();
        if (st.has_snapshot) {
            console.log(
                `[monid-pricing] synced ${st.tracked_models} models from ${st.url} (interval=${st.interval_sec}s)`,
            );
        } else {
            console.warn(
                `[monid-pricing] initial sync failed (${st.last_error}), falling back to static pricing until next retry in ${st.interval_sec}s`,
            );
        }
    }

    const handler = createGatewayHandler(bundle, { authToken, pricingCache });
    console.log(
        `[monid-gateway] listening on http://${host}:${port} (${
            Object.keys(bundle.endpoints).length
        } endpoints)`,
    );
    Deno.serve({ hostname: host, port }, handler);
}
