import { assert, assertEquals } from "@std/assert";
import { testBundle } from "@shared/testing";
import {
    recommendVideoEndpoints,
    SEEDANCE_25_LOGICAL_MODEL,
} from "./video_routing.ts";
import {
    GPT_IMAGE_LOGICAL_MODEL,
    recommendImageEndpoints,
} from "./image_routing.ts";
import { createGatewayHandler } from "./server.ts";
import {
    buildOpenAiFitBillingVars,
    DEFAULT_PRICING_SYNC_INTERVAL_SEC,
    evaluateBillingExpr,
    OpenAiFitPricingCache,
} from "./pricing_sync.ts";

Deno.test("recommend: 5s 720p text-to-video picks denebola (CNY 1.90)", async () => {
    const bundle = await testBundle();
    const res = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "a cat walking in the rain",
        resolution: "720p",
        aspect: "16:9",
        duration: 5,
    });
    assert(res.candidates.length > 0);
    assertEquals(
        res.candidates[0].endpoint_id,
        "openai-fit#v1/videos/seedance-2-5-denebola",
    );
    assertEquals(res.candidates[0].estimated_cost, 1.9);
});

Deno.test("recommend: 25s 720p with 8 images picks tier-1 evo (CNY 5.00) ahead of tier-2 gougou (CNY 5.00)", async () => {
    const bundle = await testBundle();
    const res = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "a long cinematic scene",
        resolution: "720p",
        aspect: "16:9",
        duration: 25,
        image_list: Array.from({ length: 8 }, (_, i) => ({
            url: `https://example.test/img${i}.png`,
            role: "reference_image",
        })),
    });
    assert(res.candidates.length > 0);
    assertEquals(
        res.candidates[0].endpoint_id,
        "openai-fit#v1/videos/seedance-2-5-evo",
    );
    assertEquals(res.candidates[0].tier, 1);
    assertEquals(res.candidates[0].estimated_cost, 5);
    const gougou = res.candidates.find((c) =>
        c.endpoint_id === "openai-fit#v1/videos/seedance-2-5-gougou"
    );
    assert(gougou !== undefined);
    assertEquals(gougou.tier, 2);
    assertEquals(gougou.estimated_cost, 5);
    assertEquals(
        res.candidates[res.candidates.length - 1].endpoint_id,
        "openai-fit#v1/videos/seedance-2-5-gougou",
    );
});

Deno.test("recommend: 15s 720p with reference video picks tier-1 denebola (CNY 5.70) ahead of tier-2 gougou (CNY 5.00)", async () => {
    const bundle = await testBundle();
    const res = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "remix @video1 with cinematic lighting",
        resolution: "720p",
        aspect: "16:9",
        duration: 15,
        video_list: [{ url: "https://example.test/ref.mp4" }],
    });
    assert(res.candidates.length > 0);
    assertEquals(
        res.candidates[0].endpoint_id,
        "openai-fit#v1/videos/seedance-2-5-denebola",
    );
    assertEquals(res.candidates[0].tier, 1);
    assertEquals(res.candidates[0].estimated_cost, 5.7);
    const gougou = res.candidates.find((c) =>
        c.endpoint_id === "openai-fit#v1/videos/seedance-2-5-gougou"
    );
    assert(gougou !== undefined);
    assertEquals(gougou.tier, 2);
    assertEquals(
        res.candidates[res.candidates.length - 1].endpoint_id,
        "openai-fit#v1/videos/seedance-2-5-gougou",
    );
});

Deno.test("recommend: discrete duration and per-resolution caps filter gougou/tt accurately", async () => {
    const bundle = await testBundle();

    // 7s is not in allowedSeconds for gougou or tt
    const res7s = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "a 7s clip",
        resolution: "720p",
        aspect: "16:9",
        duration: 7,
    });
    const rejected7s = new Map(
        res7s.rejected.map((r) => [r.endpoint_id, r.reason]),
    );
    assert(
        rejected7s.get("openai-fit#v1/videos/seedance-2-5-gougou")?.includes(
            "not in allowed set",
        ),
    );
    assert(
        rejected7s.get("openai-fit#v1/videos/seedance-2-5-tt")?.includes(
            "not in allowed set",
        ),
    );

    // 12s 720p exceeds tt's 720p max of 9s
    const res12s720 = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "a 12s 720p clip",
        resolution: "720p",
        aspect: "16:9",
        duration: 12,
    });
    const rejected12s = new Map(
        res12s720.rejected.map((r) => [r.endpoint_id, r.reason]),
    );
    assert(
        rejected12s.get("openai-fit#v1/videos/seedance-2-5-tt")?.includes(
            "exceeds max 9s for resolution 720p",
        ),
    );

    // 20s 480p prefers tier-1 denebola (CNY 4.60) while keeping tier-2 tt (CNY 5.00) as fallback
    const res20s480 = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "a 20s 480p clip",
        resolution: "480p",
        aspect: "16:9",
        duration: 20,
    });
    assertEquals(
        res20s480.candidates[0].endpoint_id,
        "openai-fit#v1/videos/seedance-2-5-denebola",
    );
    assertEquals(res20s480.candidates[0].tier, 1);
    assertEquals(res20s480.candidates[0].estimated_cost, 4.6);
    const ttFallback = res20s480.candidates.find((c) =>
        c.endpoint_id === "openai-fit#v1/videos/seedance-2-5-tt"
    );
    assert(ttFallback !== undefined);
    assertEquals(ttFallback.tier, 2);
    assertEquals(ttFallback.estimated_cost, 5);
    assertEquals(
        res20s480.candidates[res20s480.candidates.length - 1].endpoint_id,
        "openai-fit#v1/videos/seedance-2-5-tt",
    );

    // chovy rejects audio without image, accepts audio with image at CNY 0.48/s
    const resChovyNoImg = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "audio only ref",
        resolution: "720p",
        aspect: "16:9",
        duration: 6,
        audio_list: ["https://example.test/bgm.mp3"],
    });
    const rejectedNoImg = new Map(
        resChovyNoImg.rejected.map((r) => [r.endpoint_id, r.reason]),
    );
    assert(
        rejectedNoImg.get("openai-fit#v1/videos/seedance-2-5-chovy")?.includes(
            "at least 1 reference image",
        ),
    );

    const resChovyWithImg = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "image and audio ref",
        resolution: "720p",
        aspect: "16:9",
        duration: 6,
        image_list: [{
            url: "https://example.test/ref.png",
            role: "reference_image",
        }],
        audio_list: ["https://example.test/bgm.mp3"],
    });
    const chovyCandidate = resChovyWithImg.candidates.find(
        (c) => c.endpoint_id === "openai-fit#v1/videos/seedance-2-5-chovy",
    );
    assert(chovyCandidate !== undefined);
    assertEquals(chovyCandidate.estimated_cost, 2.88);
});

Deno.test("recommend: 10s 1080p with images picks kochab (CNY 10.00)", async () => {
    const bundle = await testBundle();
    const res = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "ultra sharp 1080p scene",
        resolution: "1080p",
        aspect: "16:9",
        duration: 10,
        image_list: [{
            url: "https://example.test/ref.png",
            role: "reference_image",
        }],
    });
    assert(res.candidates.length > 0);
    assertEquals(
        res.candidates[0].endpoint_id,
        "openai-fit#v1/videos/seedance-2-5-kochab",
    );
    assertEquals(res.candidates[0].estimated_cost, 10);
});

Deno.test("recommend: first/last frame filters out non-frame variants and picks official chain", async () => {
    const bundle = await testBundle();
    const res = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "transition smoothly between frames",
        resolution: "720p",
        aspect: "16:9",
        duration: 5,
        image_list: [
            { url: "https://example.test/first.png", role: "first_frame" },
            { url: "https://example.test/last.png", role: "end_frame" },
        ],
    });
    assertEquals(res.candidates.length, 2);
    const ids = res.candidates.map((c) => c.endpoint_id).sort();
    assertEquals(ids, [
        "openai-fit#v1/videos/doubao-seedance-2-5-gt",
        "openai-fit#v1/videos/seedance-2-5-gt-pro",
    ]);
});

Deno.test("recommend: excluding top candidate falls back to next cheapest", async () => {
    const bundle = await testBundle();
    const res = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "short clip",
        resolution: "720p",
        aspect: "16:9",
        duration: 5,
    }, {
        excludeEndpoints: ["openai-fit#v1/videos/seedance-2-5-denebola"],
    });
    assertEquals(
        res.candidates[0].endpoint_id,
        "openai-fit#v1/videos/seedance-2-5-kochab",
    );
    assertEquals(res.candidates[0].estimated_cost, 2.15);
});

Deno.test("gateway HTTP: recommend -> start -> poll end-to-end with per-request credentials", async () => {
    const bundle = await testBundle();
    let seenAuth = "";
    const mockFetch: typeof globalThis.fetch = (input, init) => {
        const req = input instanceof Request ? input : new Request(input, init);
        seenAuth = req.headers.get("authorization") ?? "";
        const url = new URL(req.url);
        if (req.method === "POST" && url.pathname === "/v1/videos") {
            return Promise.resolve(
                new Response(
                    JSON.stringify({ id: "vid_gw_123", status: "queued" }),
                    {
                        status: 200,
                        headers: { "content-type": "application/json" },
                    },
                ),
            );
        }
        if (req.method === "GET" && url.pathname === "/v1/videos/vid_gw_123") {
            return Promise.resolve(
                new Response(
                    JSON.stringify({
                        id: "vid_gw_123",
                        status: "completed",
                        video_url: "https://cdn.openai.fit/videos/gw-123.mp4",
                    }),
                    {
                        status: 200,
                        headers: { "content-type": "application/json" },
                    },
                ),
            );
        }
        return Promise.resolve(new Response("not found", { status: 404 }));
    };

    const handler = createGatewayHandler(bundle, {
        authToken: "secret-internal-token",
        fetch: mockFetch,
    });

    // Unauthorized request blocked
    const unauth = await handler(
        new Request("http://monid.local/v1/video/recommend", {
            method: "POST",
            body: "{}",
        }),
    );
    assertEquals(unauth.status, 401);

    const headers = {
        "content-type": "application/json",
        authorization: "Bearer secret-internal-token",
    };

    // 1. Recommend
    const recResp = await handler(
        new Request("http://monid.local/v1/video/recommend", {
            method: "POST",
            headers,
            body: JSON.stringify({
                unified_video_input: {
                    model: SEEDANCE_25_LOGICAL_MODEL,
                    prompt: "a dragon flying",
                    resolution: "720p",
                    aspect: "16:9",
                    duration: 5,
                },
            }),
        }),
    );
    assertEquals(recResp.status, 200);
    const recBody = await recResp.json();
    const chosen = recBody.candidates[0];
    assertEquals(chosen.endpoint_id, "openai-fit#v1/videos/seedance-2-5-denebola");

    // 2. Start with per-request credentials from LinC
    const startResp = await handler(
        new Request("http://monid.local/v1/endpoints/start", {
            method: "POST",
            headers,
            body: JSON.stringify({
                endpoint_id: chosen.endpoint_id,
                run_id: "task-001",
                input: chosen.native_input,
                credentials: { apiKey: "sk-openai-fit-from-linc" },
            }),
        }),
    );
    assertEquals(startResp.status, 200);
    const startBody = await startResp.json();
    assertEquals(startBody.status, "running");
    assertEquals(startBody.state.externalRunId, "vid_gw_123");
    assertEquals(seenAuth, "Bearer sk-openai-fit-from-linc");

    // 3. Poll
    const pollResp = await handler(
        new Request("http://monid.local/v1/endpoints/poll", {
            method: "POST",
            headers,
            body: JSON.stringify({
                endpoint_id: chosen.endpoint_id,
                run_id: "task-001",
                input: chosen.native_input,
                state: startBody.state,
                credentials: { apiKey: "sk-openai-fit-from-linc" },
            }),
        }),
    );
    assertEquals(pollResp.status, 200);
    const pollBody = await pollResp.json();
    assertEquals(pollBody.status, "succeeded");
    assertEquals(pollBody.video_urls, [
        "https://cdn.openai.fit/videos/gw-123.mp4",
    ]);
    assertEquals(pollBody.usage.credits.default, 1.9);
});

Deno.test("pricing_sync: safe billing_expr evaluator supports all forms and rejects unsafe input", () => {
    // 1. Per-call flat tier (merak: CNY 7.34)
    const merakUsd = evaluateBillingExpr('tier("按次", 1.0054794520547945)', {});
    assert(merakUsd !== null);
    assertEquals(Number((merakUsd * 7.3).toFixed(2)), 7.34);

    // 2. Nested ternary per-resolution per-second (alioth: 480p/720p/1080p/4k)
    const aliothExpr =
        'u("resolution") == "4k" ? tier("4k", u("seconds") * 0.4575342465753425) : u("resolution") == "1080p" ? tier("1080p", u("seconds") * 0.36575342465753424) : u("resolution") == "480p" ? tier("480p", u("seconds") * 0.04657534246575343) : tier("720p", u("seconds") * 0.0589041095890411)';
    assertEquals(
        Number(
            ((evaluateBillingExpr(aliothExpr, { resolution: "480p", seconds: 10 }) ??
                0) * 7.3).toFixed(2),
        ),
        3.4,
    );
    assertEquals(
        Number(
            ((evaluateBillingExpr(aliothExpr, { resolution: "720p", seconds: 10 }) ??
                0) * 7.3).toFixed(2),
        ),
        4.3,
    );
    assertEquals(
        Number(
            ((evaluateBillingExpr(
                aliothExpr,
                { resolution: "1080p", seconds: 10 },
            ) ?? 0) * 7.3).toFixed(2),
        ),
        26.7,
    );
    assertEquals(
        Number(
            ((evaluateBillingExpr(aliothExpr, { resolution: "4k", seconds: 10 }) ??
                0) * 7.3).toFixed(2),
        ),
        33.4,
    );

    // 3. Official GT Pro billed_seconds + video_input
    const gtProExpr =
        'u("resolution") == "1080p" ? (u("video_input") == "video" ? tier("1080p/video", u("billed_seconds") * 1.631988 / 7.3) : tier("1080p/none", u("billed_seconds") * 2.731806 / 7.3)) : u("resolution") == "720p" ? (u("video_input") == "video" ? tier("720p/video", u("billed_seconds") * 0.662256 / 7.3) : tier("720p/none", u("billed_seconds") * 1.10376 / 7.3)) : (u("video_input") == "video" ? tier("480p/video", u("billed_seconds") * 0.29456595 / 7.3) : tier("480p/none", u("billed_seconds") * 0.49094325 / 7.3))';
    const gtProVarsNoVid = buildOpenAiFitBillingVars({
        body: { resolution: "720p", seconds: 5, ratio: "adaptive" },
    });
    assertEquals(
        Number(
            ((evaluateBillingExpr(gtProExpr, gtProVarsNoVid) ?? 0) * 7.3).toFixed(
                4,
            ),
        ),
        5.5188,
    );
    const gtProVarsWithVid = buildOpenAiFitBillingVars({
        body: {
            resolution: "720p",
            seconds: 5,
            ratio: "16:9",
            video_urls: ["https://example.test/v.mp4"],
        },
    });
    assertEquals(gtProVarsWithVid.billed_seconds, 9);
    assertEquals(
        Number(
            ((evaluateBillingExpr(gtProExpr, gtProVarsWithVid) ?? 0) * 7.3)
                .toFixed(4),
        ),
        5.9603,
    );

    // 4. Official doubao-seedance-2.5-GT tokens + video_input
    const doubaoGtExpr =
        'u("resolution") == "1080p" ? (u("video_input") == "video" ? tier("1080p/video", u("tokens") * 0.00003358 / 7.3) : tier("1080p/none", u("tokens") * 0.00005621 / 7.3)) : u("resolution") == "720p" ? (u("video_input") == "video" ? tier("720p/video", u("tokens") * 0.00003066 / 7.3) : tier("720p/none", u("tokens") * 0.0000511 / 7.3)) : (u("video_input") == "video" ? tier("480p/video", u("tokens") * 0.00003066 / 7.3) : tier("480p/none", u("tokens") * 0.0000511 / 7.3))';
    const doubaoVars = buildOpenAiFitBillingVars({
        body: { resolution: "720p", seconds: 5, ratio: "16:9" },
    });
    assertEquals(doubaoVars.tokens, 108000);
    assertEquals(
        Number(
            ((evaluateBillingExpr(doubaoGtExpr, doubaoVars) ?? 0) * 7.3).toFixed(
                4,
            ),
        ),
        5.5188,
    );

    // 5. Reject unsafe / invalid expressions
    assertEquals(evaluateBillingExpr("Deno.exit(1)", {}), null);
    assertEquals(evaluateBillingExpr("1 + 1; 2", {}), null);
    assertEquals(evaluateBillingExpr("1 / 0", {}), null);
    assertEquals(evaluateBillingExpr('u("missing_var")', {}), null);
    assertEquals(evaluateBillingExpr("globalThis", {}), null);
});

Deno.test("pricing_sync: live price changes reorder candidates dynamically", async () => {
    const bundle = await testBundle();
    const mockCatalog = [
        { model_name: "seedance2.5-Evo", billing_expr: 'tier("按次", 1.2328767123)' }, // CNY 9.00
        { model_name: "seedance-2.5-merak", billing_expr: 'tier("按次", 0.5479452055)' }, // CNY 4.00
        { model_name: "seedance-2.5-pollux", billing_expr: 'tier("按次", 0.8808219178)' }, // CNY 6.43
        { model_name: "seedance-2.5-alioth", billing_expr: 'tier("720p", u("seconds") * 0.0589041096)' },
        { model_name: "seedance-2.5-kochab", billing_expr: 'tier("720p", u("seconds") * 0.0589041096)' },
    ];
    const cache = new OpenAiFitPricingCache({
        fetch: () =>
            Promise.resolve(
                new Response(JSON.stringify({ data: mockCatalog }), { status: 200 }),
            ),
    });
    assertEquals(await cache.refresh(), true);

    const res = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "a long cinematic scene",
        resolution: "720p",
        aspect: "16:9",
        duration: 25,
        image_list: Array.from({ length: 8 }, (_, i) => ({
            url: `https://example.test/img${i}.png`,
            role: "reference_image",
        })),
    }, { pricingProvider: cache });

    assert(res.candidates.length > 0);
    assertEquals(res.candidates[0].endpoint_id, "openai-fit#v1/videos/seedance-2-5-merak");
    assertEquals(res.candidates[0].estimated_cost, 4);
    assertEquals(res.candidates[0].price_source, "live");
    const evo = res.candidates.find((c) => c.endpoint_id === "openai-fit#v1/videos/seedance-2-5-evo");
    assert(evo !== undefined);
    assertEquals(evo.estimated_cost, 9);
    assertEquals(evo.price_source, "live");
});

Deno.test("pricing_sync: models missing from live catalog are skipped automatically", async () => {
    const bundle = await testBundle();
    // Note: seedance-2.5-alioth is omitted from live catalog
    const mockCatalog = [
        { model_name: "seedance-2.5-kochab", billing_expr: 'tier("720p", u("seconds") * 0.0589041096)' },
        { model_name: "seedance2.5-Evo", billing_expr: 'tier("按次", 0.684931506849)' },
        { model_name: "seedance-2.5-merak", billing_expr: 'tier("按次", 1.005479452055)' },
        { model_name: "seedance-2.5-pollux", billing_expr: 'tier("按次", 0.880821917808)' },
        { model_name: "seedance2.5 Chovy", billing_expr: 'tier("720p", u("seconds") * 0.065753424658)' },
    ];
    const cache = new OpenAiFitPricingCache({
        fetch: () =>
            Promise.resolve(
                new Response(JSON.stringify({ data: mockCatalog }), { status: 200 }),
            ),
    });
    assertEquals(await cache.refresh(), true);

    const res = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "short clip",
        resolution: "720p",
        aspect: "16:9",
        duration: 5,
    }, { pricingProvider: cache });

    const rejectedMap = new Map(res.rejected.map((r) => [r.endpoint_id, r.reason]));
    assert(
        rejectedMap.get("openai-fit#v1/videos/seedance-2-5-alioth")?.includes(
            "not present in live openai.fit pricing catalog",
        ),
    );
    assertEquals(res.candidates[0].endpoint_id, "openai-fit#v1/videos/seedance-2-5-kochab");
    assertEquals(res.candidates[0].price_source, "live");
});

Deno.test("pricing_sync: failed or suspiciously small refresh preserves fallback/snapshot", async () => {
    const bundle = await testBundle();
    let mode: "500" | "ok" | "tiny" = "500";
    const cache = new OpenAiFitPricingCache({
        fetch: () => {
            if (mode === "500") {
                return Promise.resolve(new Response("upstream error", { status: 500 }));
            }
            if (mode === "tiny") {
                return Promise.resolve(
                    new Response(
                        JSON.stringify({
                            data: [{ model_name: "seedance-2.5-kochab", billing_expr: 'tier("720p", 99)' }],
                        }),
                        { status: 200 },
                    ),
                );
            }
            return Promise.resolve(
                new Response(
                    JSON.stringify({
                        data: [
                            { model_name: "seedance-2.5-alioth", billing_expr: 'tier("720p", u("seconds") * 0.08)' },
                            { model_name: "seedance-2.5-kochab", billing_expr: 'tier("720p", u("seconds") * 0.0589041096)' },
                            { model_name: "seedance2.5-Evo", billing_expr: 'tier("按次", 0.684931506849)' },
                            { model_name: "seedance-2.5-merak", billing_expr: 'tier("按次", 1.005479452055)' },
                            { model_name: "seedance-2.5-pollux", billing_expr: 'tier("按次", 0.880821917808)' },
                        ],
                    }),
                    { status: 200 },
                ),
            );
        },
    });

    // Initial 500 -> fallback to static, nothing skipped
    assertEquals(await cache.refresh(), false);
    assertEquals(cache.getStatus().has_snapshot, false);
    assert(cache.getStatus().last_error !== null);
    const fallbackRes = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "short clip",
        resolution: "720p",
        aspect: "16:9",
        duration: 5,
    }, { pricingProvider: cache });
    assertEquals(fallbackRes.candidates[0].endpoint_id, "openai-fit#v1/videos/seedance-2-5-denebola");
    assertEquals(fallbackRes.candidates[0].price_source, "static");
    assertEquals(fallbackRes.candidates[0].estimated_cost, 1.9);

    // Succeed once -> snapshot populated
    mode = "ok";
    assertEquals(await cache.refresh(), true);
    assertEquals(cache.getStatus().has_snapshot, true);
    assertEquals(cache.getStatus().last_error, null);

    // Tiny catalog (2 models < 5) -> rejected, previous snapshot preserved
    mode = "tiny";
    assertEquals(await cache.refresh(), false);
    assertEquals(cache.getStatus().has_snapshot, true);
    assertEquals(cache.getStatus().tracked_models, 5);
    assert(cache.getStatus().last_error?.includes("unexpectedly small"));

    const afterTinyRes = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "short clip",
        resolution: "720p",
        aspect: "16:9",
        duration: 5,
    }, { pricingProvider: cache });
    assertEquals(afterTinyRes.candidates[0].endpoint_id, "openai-fit#v1/videos/seedance-2-5-kochab");
    assertEquals(afterTinyRes.candidates[0].price_source, "live");
});

Deno.test("gateway HTTP: /healthz and /v1/video/recommend expose live pricing cache", async () => {
    const bundle = await testBundle();
    const mockCatalog = [
        { model_name: "seedance-2.5-alioth", billing_expr: 'tier("720p", u("seconds") * 0.05)' }, // 5s -> CNY 1.825
        { model_name: "seedance-2.5-kochab", billing_expr: 'tier("720p", u("seconds") * 0.0589041096)' },
        { model_name: "seedance2.5-Evo", billing_expr: 'tier("按次", 0.684931506849)' },
        { model_name: "seedance-2.5-merak", billing_expr: 'tier("按次", 1.005479452055)' },
        { model_name: "seedance-2.5-pollux", billing_expr: 'tier("按次", 0.880821917808)' },
    ];
    const cache = new OpenAiFitPricingCache({
        fetch: () =>
            Promise.resolve(
                new Response(JSON.stringify({ data: mockCatalog }), { status: 200 }),
            ),
    });

    try {
        await cache.startAutoRefresh();
        const handler = createGatewayHandler(bundle, {
            authToken: "secret-internal-token",
            pricingCache: cache,
        });

        const healthResp = await handler(new Request("http://monid.local/healthz"));
        assertEquals(healthResp.status, 200);
        const healthBody = await healthResp.json();
        assertEquals(healthBody.pricing.has_snapshot, true);
        assertEquals(healthBody.pricing.interval_sec, DEFAULT_PRICING_SYNC_INTERVAL_SEC);
        assertEquals(healthBody.pricing.tracked_models, 5);

        const recResp = await handler(
            new Request("http://monid.local/v1/video/recommend", {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    authorization: "Bearer secret-internal-token",
                },
                body: JSON.stringify({
                    unified_video_input: {
                        model: SEEDANCE_25_LOGICAL_MODEL,
                        prompt: "a dragon flying",
                        resolution: "720p",
                        aspect: "16:9",
                        duration: 5,
                    },
                }),
            }),
        );
        assertEquals(recResp.status, 200);
        const recBody = await recResp.json();
        assertEquals(recBody.candidates[0].endpoint_id, "openai-fit#v1/videos/seedance-2-5-alioth");
        assertEquals(recBody.candidates[0].price_source, "live");
        assertEquals(recBody.candidates[0].estimated_cost, 1.825);
    } finally {
        cache.stopAutoRefresh();
    }
});

Deno.test("recommend: denebola audioRequiresVisual + ratio5 and atria flat 5.80 routing", async () => {
    const bundle = await testBundle();

    // Audio without image/video rejects denebola
    const resAudioOnly = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "audio only",
        resolution: "720p",
        aspect: "16:9",
        duration: 6,
        audio_list: ["https://example.test/bgm.mp3"],
    });
    const rejAudioOnly = new Map(resAudioOnly.rejected.map((r) => [r.endpoint_id, r.reason]));
    assert(
        rejAudioOnly.get("openai-fit#v1/videos/seedance-2-5-denebola")?.includes(
            "at least 1 reference image or video",
        ),
    );

    // Audio with reference video accepts denebola (CNY 2.28 for 6s 720p)
    const resAudioWithVid = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "video + audio",
        resolution: "720p",
        aspect: "16:9",
        duration: 6,
        video_list: [{ url: "https://example.test/ref.mp4" }],
        audio_list: ["https://example.test/bgm.mp3"],
    });
    assertEquals(resAudioWithVid.candidates[0].endpoint_id, "openai-fit#v1/videos/seedance-2-5-denebola");
    assertEquals(resAudioWithVid.candidates[0].estimated_cost, 2.28);

    // 21:9 rejects denebola (RATIOS_5) and picks atria (CNY 5.80) for 20s 720p when evo/sabik are excluded
    const res219 = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "ultrawide scene",
        resolution: "720p",
        aspect: "21:9",
        duration: 20,
    }, {
        excludeEndpoints: [
            "openai-fit#v1/videos/seedance-2-5-evo",
            "openai-fit#v1/videos/seedance-2-5-sabik",
        ],
    });
    const rej219 = new Map(res219.rejected.map((r) => [r.endpoint_id, r.reason]));
    assert(
        rej219.get("openai-fit#v1/videos/seedance-2-5-denebola")?.includes(
            "unsupported aspect ratio 21:9",
        ),
    );
    assertEquals(res219.candidates[0].endpoint_id, "openai-fit#v1/videos/seedance-2-5-atria");
    assertEquals(res219.candidates[0].estimated_cost, 5.8);
});

Deno.test("recommend: sabik flat 5.00, gienah mediaRequiresImage, and alioth video_seconds live pricing", async () => {
    const bundle = await testBundle();

    // sabik (CNY 5.00) beats atria (CNY 5.80) for 20s 720p
    const resSabik = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "long scene",
        resolution: "720p",
        aspect: "16:9",
        duration: 20,
    }, {
        excludeEndpoints: ["openai-fit#v1/videos/seedance-2-5-evo"],
    });
    assertEquals(resSabik.candidates[0].endpoint_id, "openai-fit#v1/videos/seedance-2-5-sabik");
    assertEquals(resSabik.candidates[0].estimated_cost, 5);

    // gienah rejects video without image, accepts video + image at CNY 5.80
    const resGienahNoImg = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "video only ref",
        resolution: "720p",
        aspect: "16:9",
        duration: 20,
        video_list: [{ url: "https://example.test/ref.mp4" }],
    });
    const rejGienah = new Map(resGienahNoImg.rejected.map((r) => [r.endpoint_id, r.reason]));
    assert(
        rejGienah.get("openai-fit#v1/videos/seedance-2-5-gienah")?.includes(
            "at least 1 reference image",
        ),
    );

    const resGienahWithImg = await recommendVideoEndpoints(bundle, {
        model: SEEDANCE_25_LOGICAL_MODEL,
        prompt: "video + image ref",
        resolution: "720p",
        aspect: "16:9",
        duration: 20,
        image_list: [{ url: "https://example.test/ref.png", role: "reference_image" }],
        video_list: [{ url: "https://example.test/ref.mp4" }],
    });
    assertEquals(resGienahWithImg.candidates[0].endpoint_id, "openai-fit#v1/videos/seedance-2-5-gienah");
    assertEquals(resGienahWithImg.candidates[0].estimated_cost, 5.8);

    // alioth new billing_expr with u("video_seconds") evaluates cleanly
    const aliothExpr =
        'u("resolution") == "4k" ? tier("4k", u("seconds") * 0.4575342465753425 + u("video_seconds") * 3.34 / 7.3) : u("resolution") == "1080p" ? tier("1080p", u("seconds") * 0.36575342465753424 + u("video_seconds") * 2.67 / 7.3) : u("resolution") == "480p" ? tier("480p", u("seconds") * 0.04657534246575343 + u("video_seconds") * 0.27 / 7.3) : tier("720p", u("seconds") * 0.07397260273972603 + u("video_seconds") * 0.48 / 7.3)';
    const noVidVars = buildOpenAiFitBillingVars({ body: { resolution: "720p", seconds: 10 } });
    assertEquals(noVidVars.video_seconds, 0);
    assertEquals(Number(((evaluateBillingExpr(aliothExpr, noVidVars) ?? 0) * 7.3).toFixed(2)), 5.4);
    const withVidVars = buildOpenAiFitBillingVars({
        body: { resolution: "720p", seconds: 10, video_urls: ["https://example.test/ref.mp4"] },
    });
    assertEquals(withVidVars.video_seconds, 15);
    assertEquals(Number(((evaluateBillingExpr(aliothExpr, withVidVars) ?? 0) * 7.3).toFixed(2)), 12.6);
});

Deno.test("image recommend: 1K text-to-image picks gpt-image-2 (CNY 0.025); 4K filters out 1K/2K models and picks 2.5-flare (CNY 0.05)", async () => {
    const bundle = await testBundle();

    const res1k = await recommendImageEndpoints(bundle, {
        model: GPT_IMAGE_LOGICAL_MODEL,
        prompt: "a red apple on a wooden table",
        resolution: "1k",
        aspect: "1:1",
    });
    assertEquals(res1k.candidates.length, 8);
    assertEquals(
        res1k.candidates[0].endpoint_id,
        "openai-fit#v1/images/gpt-image-2",
    );
    assertEquals(res1k.candidates[0].estimated_cost, 0.025);

    const res4k = await recommendImageEndpoints(bundle, {
        model: GPT_IMAGE_LOGICAL_MODEL,
        prompt: "ultra detailed landscape",
        resolution: "4k",
        aspect: "16:9",
    });
    assertEquals(res4k.candidates.length, 4);
    assertEquals(
        res4k.candidates[0].endpoint_id,
        "openai-fit#v1/images/gpt-image-2-5-flare",
    );
    assertEquals(res4k.candidates[0].estimated_cost, 0.05);
    assertEquals(
        (res4k.candidates[0].native_input.body as Record<string, unknown>).size,
        "3840x2160",
    );
});

Deno.test("image recommend: 18 reference images filters out maxImages<=16 models and picks 2.5-flare", async () => {
    const bundle = await testBundle();
    const res = await recommendImageEndpoints(bundle, {
        model: GPT_IMAGE_LOGICAL_MODEL,
        prompt: "combine all character references",
        image_list: Array.from(
            { length: 18 },
            (_, i) => `https://example.test/ref-${i}.png`,
        ),
    });
    assertEquals(res.candidates.length, 2);
    assertEquals(
        res.candidates[0].endpoint_id,
        "openai-fit#v1/images/gpt-image-2-5-flare",
    );
    assertEquals(
        res.candidates[1].endpoint_id,
        "openai-fit#v1/images/gpt-image-2-5-sunburst",
    );
});

Deno.test("gateway HTTP: /v1/image/recommend -> /v1/endpoints/start (generations & edits) end-to-end", async () => {
    const bundle = await testBundle();
    const seenPaths: string[] = [];
    const mockFetch: typeof globalThis.fetch = async (input) => {
        const url = typeof input === "string"
            ? input
            : input instanceof Request
            ? input.url
            : String(input);
        const parsed = new URL(url);
        seenPaths.push(parsed.pathname);
        return new Response(
            JSON.stringify({
                created: 1760000000,
                data: [{ url: "https://cdn.openai.fit/images/out.png" }],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
        );
    };

    const handler = createGatewayHandler(bundle, { fetch: mockFetch });

    // 1. Recommend for 4K
    const recRes = await handler(
        new Request("http://localhost/v1/image/recommend", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                unified_image_input: {
                    model: "gpt-image",
                    prompt: "a futuristic city",
                    resolution: "4k",
                    aspect: "16:9",
                },
            }),
        }),
    );
    assertEquals(recRes.status, 200);
    const recBody = await recRes.json();
    assertEquals(
        recBody.candidates[0].endpoint_id,
        "openai-fit#v1/images/gpt-image-2-5-flare",
    );

    // 2. Start text-to-image with unified_image_input -> /v1/images/generations
    const genRes = await handler(
        new Request("http://localhost/v1/endpoints/start", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                endpoint_id: recBody.candidates[0].endpoint_id,
                unified_image_input: {
                    model: "gpt-image",
                    prompt: "a futuristic city",
                    resolution: "4k",
                    aspect: "16:9",
                },
                credentials: { api_key: "sk-test" },
            }),
        }),
    );
    assertEquals(genRes.status, 200);
    const genBody = await genRes.json();
    assertEquals(genBody.status, "succeeded");
    assertEquals(genBody.image_urls, ["https://cdn.openai.fit/images/out.png"]);

    // 3. Start image-to-image edit with unified_image_input -> /v1/images/edits
    const editRes = await handler(
        new Request("http://localhost/v1/endpoints/start", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                endpoint_id: recBody.candidates[0].endpoint_id,
                unified_image_input: {
                    model: "gpt-image",
                    prompt: "add neon lights",
                    image_list: ["https://example.test/base.png"],
                },
                credentials: { api_key: "sk-test" },
            }),
        }),
    );
    assertEquals(editRes.status, 200);
    const editBody = await editRes.json();
    assertEquals(editBody.status, "succeeded");
    assertEquals(editBody.image_urls, ["https://cdn.openai.fit/images/out.png"]);
    assertEquals(seenPaths, ["/v1/images/generations", "/v1/images/edits"]);
});

Deno.test("image recommend: tiered fallback (4k -> 2k -> 1k) reports resolved_resolution and downgraded", async () => {
    const bundle = await testBundle();

    const r4k169 = await recommendImageEndpoints(bundle, {
        model: "gpt-image-2.5",
        prompt: "wide scene",
        resolution: "4k",
        aspect: "16:9",
    });
    assertEquals(
        (r4k169.candidates[0].native_input.body as Record<string, unknown>).size,
        "3840x2160",
    );
    assertEquals(r4k169.candidates[0].resolved_resolution, "4k");
    assertEquals(r4k169.candidates[0].downgraded, undefined);

    const r4k43 = await recommendImageEndpoints(bundle, {
        model: "gpt-image-2.5",
        prompt: "classic ratio",
        resolution: "4k",
        aspect: "4:3",
    });
    assertEquals(
        (r4k43.candidates[0].native_input.body as Record<string, unknown>).size,
        "2048x1536",
    );
    assertEquals(r4k43.candidates[0].resolved_resolution, "2k");
    assertEquals(r4k43.candidates[0].downgraded, true);

    const r4k11 = await recommendImageEndpoints(bundle, {
        model: "gpt-image-2.5",
        prompt: "square scene",
        resolution: "4k",
        aspect: "1:1",
    });
    assertEquals(
        (r4k11.candidates[0].native_input.body as Record<string, unknown>).size,
        "2048x2048",
    );
    assertEquals(r4k11.candidates[0].resolved_resolution, "2k");
    assertEquals(r4k11.candidates[0].downgraded, true);

    const r2k32 = await recommendImageEndpoints(bundle, {
        model: "gpt-image-2.5",
        prompt: "photo ratio",
        resolution: "2k",
        aspect: "3:2",
    });
    assertEquals(
        (r2k32.candidates[0].native_input.body as Record<string, unknown>).size,
        "1536x1024",
    );
    assertEquals(r2k32.candidates[0].resolved_resolution, "1k");
    assertEquals(r2k32.candidates[0].downgraded, true);

    const rBad = await recommendImageEndpoints(bundle, {
        model: "gpt-image-2.5",
        prompt: "bad aspect",
        resolution: "4k",
        aspect: "21:9",
    });
    assertEquals(rBad.candidates.length, 0);
});
