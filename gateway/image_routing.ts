import {
    type Bundle,
    type Json,
    type RunInput,
    sealUnit,
    type Usage,
} from "@shared/core";
import { Engine } from "@monid/connector-engine";
import { type LivePricingProvider } from "./pricing_sync.ts";

export type UnifiedImageRef = string | { url: string };

/**
 * Canonical unified image request allowing callers to route across image
 * generation & editing endpoints without knowing upstream model quirks.
 */
export interface UnifiedImageInput {
    /** Logical family (e.g. "gpt-image", "gpt-image-2.5") or exact upstream model name. */
    model: string;
    prompt: string;
    /** Explicit WxH size (e.g. "1024x1024", "2048x1152", "3840x2160") or "auto". */
    size?: string;
    /** Aspect ratio hint (e.g. "1:1", "16:9", "9:16", "4:3", "3:4") used when size is omitted. */
    aspect?: string;
    /** Resolution tier hint: "1k", "2k", or "4k". */
    resolution?: string;
    /** Quality tier: "auto" | "low" | "medium" | "high" | "xhigh". */
    quality?: string;
    response_format?: "url" | "b64_json";
    /** Reference images (HTTPS URLs or data:image base64) for image editing. */
    image_list?: UnifiedImageRef[];
}

export type ImageResolutionTier = "1k" | "2k" | "4k";

export interface ImageVariantRule {
    endpointId: string;
    provider: string;
    /** Logical families this endpoint can serve (e.g. ["gpt-image", "gpt-image-2.5"]). */
    logicalModels: readonly string[];
    upstreamModel: string;
    /** Stability tier: lower is preferred before cost (1 = primary, 2 = secondary). */
    tier: number;
    priority: number;
    supportedTiers: readonly ImageResolutionTier[];
    maxImages: number;
    /** If set, explicit WxH sizes must be in this set. */
    allowedSizes?: readonly string[];
    /** True if the upstream route ignores explicit size (e.g. codex 2.6 fixed 1K). */
    ignoresSize?: boolean;
}

const STABLE_25_SIZES = [
    "1024x1024",
    "1536x864",
    "864x1536",
    "1536x1152",
    "1152x1536",
    "1536x1024",
    "1024x1536",
    "2048x1152",
    "2048x2048",
    "1152x2048",
    "2048x1536",
    "1536x2048",
    "3840x2160",
    "2160x3840",
] as const;

export const GPT_IMAGE_LOGICAL_MODEL = "gpt-image";

/**
 * Routing rules for openai.fit GPT Image endpoints.
 */
export const IMAGE_VARIANT_RULES: readonly ImageVariantRule[] = [
    {
        endpointId: "openai-fit#v1/images/gpt-image-2",
        provider: "openai-fit",
        logicalModels: ["gpt-image", "gpt-image-2"],
        upstreamModel: "gpt-image-2",
        tier: 1,
        priority: 10,
        supportedTiers: ["1k"],
        maxImages: 16,
    },
    {
        endpointId: "openai-fit#v1/images/gpt-image-2-5-flare",
        provider: "openai-fit",
        logicalModels: ["gpt-image", "gpt-image-2.5", "gpt-image-2.5-flare"],
        upstreamModel: "gpt-image-2.5-flare",
        tier: 1,
        priority: 20,
        supportedTiers: ["1k", "2k", "4k"],
        maxImages: 20,
    },
    {
        endpointId: "openai-fit#v1/images/gpt-image-2-5-sunburst",
        provider: "openai-fit",
        logicalModels: ["gpt-image", "gpt-image-2.5", "gpt-image-2.5-sunburst"],
        upstreamModel: "gpt-image-2.5-sunburst",
        tier: 1,
        priority: 25,
        supportedTiers: ["1k", "2k", "4k"],
        maxImages: 20,
    },
    {
        endpointId: "openai-fit#v1/images/gpt-image-2-5-flare-stable",
        provider: "openai-fit",
        logicalModels: [
            "gpt-image",
            "gpt-image-2.5",
            "gpt-image-2.5-flare-stable",
        ],
        upstreamModel: "gpt-image-2.5-flare-stable",
        tier: 1,
        priority: 30,
        supportedTiers: ["1k", "2k", "4k"],
        maxImages: 10,
        allowedSizes: STABLE_25_SIZES,
    },
    {
        endpointId: "openai-fit#v1/images/gpt-image-2-5-sunburst-stable",
        provider: "openai-fit",
        logicalModels: [
            "gpt-image",
            "gpt-image-2.5",
            "gpt-image-2.5-sunburst-stable",
        ],
        upstreamModel: "gpt-image-2.5-sunburst-stable",
        tier: 1,
        priority: 35,
        supportedTiers: ["1k", "2k", "4k"],
        maxImages: 10,
        allowedSizes: STABLE_25_SIZES,
    },
    {
        endpointId: "openai-fit#v1/images/gpt-image-2-6-flare",
        provider: "openai-fit",
        logicalModels: ["gpt-image", "gpt-image-2.6", "gpt-image-2.6-flare"],
        upstreamModel: "gpt-image-2.6-flare",
        tier: 1,
        priority: 40,
        supportedTiers: ["1k"],
        maxImages: 3,
        ignoresSize: true,
    },
    {
        endpointId: "openai-fit#v1/images/gpt-image-2-6-sunburst",
        provider: "openai-fit",
        logicalModels: ["gpt-image", "gpt-image-2.6", "gpt-image-2.6-sunburst"],
        upstreamModel: "gpt-image-2.6-sunburst",
        tier: 1,
        priority: 45,
        supportedTiers: ["1k"],
        maxImages: 3,
        ignoresSize: true,
    },
    {
        endpointId: "openai-fit#v1/images/gpt-image-2-codex",
        provider: "openai-fit",
        logicalModels: ["gpt-image", "gpt-image-2", "gpt-image-2-codex"],
        upstreamModel: "gpt-image-2-codex",
        tier: 1,
        priority: 50,
        supportedTiers: ["1k", "2k"],
        maxImages: 16,
    },
    {
        endpointId: "openai-fit#v1/images/gpt-image-2-codex-max",
        provider: "openai-fit",
        logicalModels: ["gpt-image", "gpt-image-2", "gpt-image-2-codex-MAX"],
        upstreamModel: "gpt-image-2-codex-MAX",
        tier: 1,
        priority: 60,
        supportedTiers: ["2k"],
        maxImages: 16,
    },
];

const ASPECT_TO_SIZE: Record<
    ImageResolutionTier,
    Record<string, string>
> = {
    "1k": {
        "1:1": "1024x1024",
        "16:9": "1536x864",
        "9:16": "864x1536",
        "4:3": "1536x1152",
        "3:4": "1152x1536",
        "3:2": "1536x1024",
        "2:3": "1024x1536",
    },
    "2k": {
        "1:1": "2048x2048",
        "16:9": "2048x1152",
        "9:16": "1152x2048",
        "4:3": "2048x1536",
        "3:4": "1536x2048",
    },
    "4k": {
        "16:9": "3840x2160",
        "9:16": "2160x3840",
    },
};

export function findImageVariantRule(
    endpointId: string,
): ImageVariantRule | undefined {
    return IMAGE_VARIANT_RULES.find((r) => r.endpointId === endpointId);
}

function inferTierFromSize(size: string): ImageResolutionTier | undefined {
    const s = size.trim().toLowerCase();
    if (s === "" || s === "auto") return undefined;
    const m = /^(\d+)x(\d+)$/.exec(s);
    if (!m) return undefined;
    const maxDim = Math.max(Number(m[1]), Number(m[2]));
    if (maxDim >= 3000) return "4k";
    if (maxDim >= 1800) return "2k";
    return "1k";
}

function normalizeImageList(refs?: UnifiedImageRef[]): string[] {
    if (!Array.isArray(refs)) return [];
    const out: string[] = [];
    for (const ref of refs) {
        const url = typeof ref === "string" ? ref.trim() : (ref?.url ?? "").trim();
        if (url !== "") out.push(url);
    }
    return out;
}

export type ImageTranslationResult =
    | {
        ok: true;
        input: RunInput;
        resolvedResolution?: ImageResolutionTier;
        downgraded?: boolean;
    }
    | { ok: false; reason: string };

const TIER_FALLBACK_ORDER: Record<
    ImageResolutionTier,
    readonly ImageResolutionTier[]
> = {
    "4k": ["4k", "2k", "1k"],
    "2k": ["2k", "1k"],
    "1k": ["1k"],
};

export function translateUnifiedImageInput(
    rule: ImageVariantRule,
    req: UnifiedImageInput,
): ImageTranslationResult {
    const prompt = (req.prompt ?? "").trim();
    if (!prompt) {
        return { ok: false, reason: "prompt is required" };
    }

    const images = normalizeImageList(req.image_list);
    if (images.length > rule.maxImages) {
        return {
            ok: false,
            reason: `reference images ${images.length} exceeds max ${rule.maxImages}`,
        };
    }

    const rawRes = (req.resolution ?? "").trim().toLowerCase();
    if (
        rawRes !== "" &&
        rawRes !== "1k" &&
        rawRes !== "2k" &&
        rawRes !== "4k"
    ) {
        return {
            ok: false,
            reason: `unsupported resolution tier ${req.resolution}`,
        };
    }
    const requestedTier = rawRes !== ""
        ? (rawRes as ImageResolutionTier)
        : undefined;

    if (requestedTier && !rule.supportedTiers.includes(requestedTier)) {
        return {
            ok: false,
            reason: `resolution tier ${requestedTier} not supported by ${rule.upstreamModel}`,
        };
    }

    let size = (req.size ?? "").trim();
    const aspect = (req.aspect ?? "").trim();
    let resolvedResolution: ImageResolutionTier | undefined = requestedTier;
    let downgraded = false;

    if (size === "" && aspect !== "") {
        const targetTier: ImageResolutionTier = requestedTier ??
            (rule.supportedTiers.includes("2k") && !rule.supportedTiers.includes("1k")
                ? "2k"
                : "1k");
        let mapped: string | undefined;
        let matchedTier: ImageResolutionTier | undefined;
        for (const candidateTier of TIER_FALLBACK_ORDER[targetTier]) {
            const candidateSize = ASPECT_TO_SIZE[candidateTier]?.[aspect];
            if (!candidateSize) continue;
            const tierAllowed = rule.supportedTiers.includes(candidateTier) ||
                (rule.upstreamModel === "gpt-image-2-codex-MAX" &&
                    candidateTier === "1k");
            if (!tierAllowed) continue;
            mapped = candidateSize;
            matchedTier = candidateTier;
            break;
        }
        if (!mapped || !matchedTier) {
            return {
                ok: false,
                reason: `unsupported aspect ratio ${aspect} for tier ${targetTier}`,
            };
        }
        size = mapped;
        resolvedResolution = matchedTier;
        downgraded = requestedTier !== undefined && matchedTier !== requestedTier;
    } else if (size === "" && requestedTier !== undefined) {
        size = requestedTier === "4k"
            ? "3840x2160"
            : requestedTier === "2k"
            ? "2048x1152"
            : "1024x1024";
    }

    if (size !== "" && size.toLowerCase() !== "auto") {
        const sizeTier = inferTierFromSize(size);
        if (sizeTier && !rule.supportedTiers.includes(sizeTier)) {
            if (!(rule.upstreamModel === "gpt-image-2-codex-MAX" && sizeTier === "1k")) {
                return {
                    ok: false,
                    reason: `size ${size} (${sizeTier}) not supported by ${rule.upstreamModel}`,
                };
            }
        }
        if (rule.allowedSizes && !rule.allowedSizes.includes(size)) {
            return {
                ok: false,
                reason: `size ${size} not in allowed sizes for ${rule.upstreamModel}`,
            };
        }
    }

    const body: Record<string, Json> = {
        prompt,
    };
    if (size !== "" && !rule.ignoresSize) {
        body.size = size;
    }
    if (req.quality && req.quality.trim() !== "") {
        body.quality = req.quality.trim();
    }
    if (req.response_format) {
        body.response_format = req.response_format;
    }
    if (images.length > 0) {
        body.images = images;
    }

    return {
        ok: true,
        input: { body },
        ...(resolvedResolution ? { resolvedResolution } : {}),
        ...(downgraded ? { downgraded } : {}),
    };
}

export interface ImageRecommendOptions {
    provider?: string;
    excludeEndpoints?: string[];
    pricingProvider?: LivePricingProvider;
}

export interface RecommendedImageCandidate {
    endpoint_id: string;
    provider: string;
    upstream_model: string;
    tier: number;
    estimated_cost: number;
    currency: string;
    pricing_source: "live" | "static";
    resolved_resolution?: ImageResolutionTier;
    downgraded?: boolean;
    native_input: RunInput;
}

export interface RejectedImageCandidate {
    endpoint_id: string;
    upstream_model: string;
    reason: string;
}

export interface ImageRecommendResult {
    logical_model: string;
    candidates: RecommendedImageCandidate[];
    rejected: RejectedImageCandidate[];
}

function sumCredits(usage: Usage): number {
    let total = 0;
    for (const v of Object.values(usage.credits ?? {})) {
        if (typeof v === "number" && Number.isFinite(v)) total += v;
    }
    return Math.round(total * 10000) / 10000;
}

function matchesLogicalModel(rule: ImageVariantRule, query: string): boolean {
    const q = query.trim().toLowerCase();
    if (q === "") return false;
    if (rule.upstreamModel.toLowerCase() === q) return true;
    return rule.logicalModels.some((m) => m.toLowerCase() === q);
}

/**
 * Filter all candidate variants for a logical image model, run pure in-memory
 * schema validation + cost estimation via Monid Engine, and return candidates
 * sorted by tier and lowest estimated procurement cost.
 */
export async function recommendImageEndpoints(
    bundle: Bundle,
    req: UnifiedImageInput,
    opts: ImageRecommendOptions = {},
): Promise<ImageRecommendResult> {
    const logicalModel = (req.model ?? "").trim();
    const excluded = new Set(opts.excludeEndpoints ?? []);
    const rules = IMAGE_VARIANT_RULES.filter((r) => {
        if (!matchesLogicalModel(r, logicalModel)) return false;
        if (opts.provider && r.provider !== opts.provider) return false;
        return true;
    });

    const engine = new Engine({
        transport: {
            execute: () =>
                Promise.reject(new Error("recommend is pure — no IO allowed")),
        },
    });

    const candidates: RecommendedImageCandidate[] = [];
    const rejected: RejectedImageCandidate[] = [];

    for (const rule of rules) {
        if (excluded.has(rule.endpointId)) {
            rejected.push({
                endpoint_id: rule.endpointId,
                upstream_model: rule.upstreamModel,
                reason: "excluded by caller",
            });
            continue;
        }
        if (!(rule.endpointId in bundle.endpoints)) {
            rejected.push({
                endpoint_id: rule.endpointId,
                upstream_model: rule.upstreamModel,
                reason: "endpoint not present in compiled bundle",
            });
            continue;
        }

        const translated = translateUnifiedImageInput(rule, req);
        if (!translated.ok) {
            rejected.push({
                endpoint_id: rule.endpointId,
                upstream_model: rule.upstreamModel,
                reason: translated.reason,
            });
            continue;
        }

        try {
            const loaded = await engine.load(sealUnit(bundle, rule.endpointId));
            const est = await loaded.estimate(translated.input);
            const staticCost = sumCredits(est);

            let estimatedCost = staticCost;
            let pricingSource: "live" | "static" = "static";
            if (opts.pricingProvider) {
                const live = opts.pricingProvider.resolveCost(
                    rule.provider,
                    rule.upstreamModel,
                    translated.input,
                );
                if (live.status === "unavailable") {
                    rejected.push({
                        endpoint_id: rule.endpointId,
                        upstream_model: rule.upstreamModel,
                        reason: live.reason,
                    });
                    continue;
                }
                if (live.status === "ok") {
                    estimatedCost = live.costCny;
                    pricingSource = "live";
                }
            }

            candidates.push({
                endpoint_id: rule.endpointId,
                provider: rule.provider,
                upstream_model: rule.upstreamModel,
                tier: rule.tier,
                estimated_cost: estimatedCost,
                currency: "CNY",
                pricing_source: pricingSource,
                ...(translated.resolvedResolution
                    ? { resolved_resolution: translated.resolvedResolution }
                    : {}),
                ...(translated.downgraded !== undefined
                    ? { downgraded: translated.downgraded }
                    : {}),
                native_input: translated.input,
            });
        } catch (err) {
            rejected.push({
                endpoint_id: rule.endpointId,
                upstream_model: rule.upstreamModel,
                reason: err instanceof Error ? err.message : String(err),
            });
        }
    }

    candidates.sort((a, b) => {
        if (a.tier !== b.tier) return a.tier - b.tier;
        if (a.estimated_cost !== b.estimated_cost) {
            return a.estimated_cost - b.estimated_cost;
        }
        const pa = findImageVariantRule(a.endpoint_id)?.priority ?? 999;
        const pb = findImageVariantRule(b.endpoint_id)?.priority ?? 999;
        return pa - pb;
    });

    return {
        logical_model: logicalModel,
        candidates,
        rejected,
    };
}
