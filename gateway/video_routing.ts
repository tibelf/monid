import {
    type Bundle,
    type Json,
    type RunInput,
    sealUnit,
    type Usage,
} from "@shared/core";
import { Engine } from "@monid/connector-engine";
import { type LivePricingProvider } from "./pricing_sync.ts";

export interface UnifiedVideoImage {
    url: string;
    role?: "first_frame" | "end_frame" | "reference_image" | string;
}

export interface UnifiedVideoRefVideo {
    url: string;
    refer_type?: string;
    keep_original_sound?: string;
}

/**
 * Canonical unified video request matching LinC's UnifiedVideoRequest contract.
 * LinC Go backend sends this shape directly to Monid Gateway without knowing
 * any upstream provider field names.
 */
export interface UnifiedVideoInput {
    model: string;
    prompt: string;
    resolution?: string;
    aspect?: string;
    duration?: number;
    video_mode?: string;
    generate_audio?: boolean;
    watermark?: boolean;
    image_list?: UnifiedVideoImage[];
    video_list?: UnifiedVideoRefVideo[];
    audio_list?: string[];
    auto_create_assets?: boolean;
}

export interface VideoVariantRule {
    endpointId: string;
    provider: string;
    logicalModel: string;
    upstreamModel: string;
    /** Stability tier: lower is preferred before cost (1 = primary, 2 = unstable fallback). Defaults to 1. */
    tier?: number;
    priority: number;
    minSeconds: number;
    maxSeconds: number;
    allowedSeconds?: readonly number[];
    maxSecondsByResolution?: Record<string, number>;
    allowAutoSeconds?: boolean;
    resolutions: readonly string[];
    ratios: readonly string[];
    maxImages: number;
    maxVideos: number;
    maxAudios: number;
    maxTotalAssets?: number;
    supportsFrames: boolean;
    supportsOfficialParams: boolean;
    supportsRealHuman?: boolean;
    audioRequiresImage?: boolean;
    audioRequiresVisual?: boolean;
    mediaRequiresImage?: boolean;
    minSecondsWhenHeavyRef?: number;
}

const RATIOS_5 = ["16:9", "9:16", "4:3", "3:4", "1:1"] as const;
const RATIOS_6 = ["16:9", "9:16", "4:3", "3:4", "1:1", "21:9"] as const;
const RATIOS_AUTO = ["auto", ...RATIOS_6] as const;
const RATIOS_ADAPTIVE = ["adaptive", ...RATIOS_6] as const;

export const SEEDANCE_25_LOGICAL_MODEL = "doubao-seedance-2-5-260628";

/**
 * All 26 standard Seedance 2.5 variants on openai.fit.
 * Excludes fast/flash variants (e.g. seedance-2.5-fast-albireo, seedance-2.5-flash-OvO) by product contract.
 */
export const VIDEO_VARIANT_RULES: readonly VideoVariantRule[] = [
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-denebola",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-denebola",
        priority: 102,
        minSeconds: 4,
        maxSeconds: 30,
        resolutions: ["480p", "720p"],
        ratios: RATIOS_5,
        maxImages: 9,
        maxVideos: 3,
        maxAudios: 3,
        supportsFrames: false,
        supportsOfficialParams: false,
        audioRequiresVisual: true,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-atria",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-atria",
        priority: 101,
        minSeconds: 4,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-alioth",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-alioth",
        priority: 100,
        minSeconds: 4,
        maxSeconds: 30,
        resolutions: ["480p", "720p", "1080p", "4k"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 10,
        maxAudios: 10,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-sabik",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-sabik",
        priority: 99,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-gienah",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-gienah",
        priority: 98,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 10,
        maxAudios: 10,
        supportsFrames: false,
        supportsOfficialParams: false,
        mediaRequiresImage: true,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-evo",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance2.5-Evo",
        priority: 99,
        minSeconds: 4,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-gougou",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance2.5 GouGou",
        tier: 2, // Demoted to fallback due to upstream instability
        priority: 98,
        minSeconds: 4,
        maxSeconds: 30,
        allowedSeconds: [4, 5, 6, 8, 10, 12, 15, 20, 25, 30],
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 10,
        maxAudios: 10,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-tt",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-tt",
        tier: 2, // Demoted to fallback due to upstream instability
        priority: 97,
        minSeconds: 4,
        maxSeconds: 20,
        allowedSeconds: [4, 5, 6, 8, 9, 10, 12, 15, 20],
        resolutions: ["480p", "720p"],
        maxSecondsByResolution: { "480p": 20, "720p": 9 },
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 10,
        maxAudios: 10,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-merak",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-merak",
        priority: 95,
        minSeconds: 4,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 10,
        maxVideos: 0,
        maxAudios: 5,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-pollux",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-pollux",
        priority: 90,
        minSeconds: 4,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 10,
        maxAudios: 10,
        maxTotalAssets: 30,
        supportsFrames: false,
        supportsOfficialParams: false,
        audioRequiresImage: true,
        minSecondsWhenHeavyRef: 5,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-kochab",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-kochab",
        priority: 85,
        minSeconds: 4,
        maxSeconds: 30,
        resolutions: ["480p", "720p", "1080p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-mirfak",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-mirfak",
        priority: 80,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["480p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-chovy",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance2.5 Chovy",
        priority: 78,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 10,
        supportsFrames: false,
        supportsOfficialParams: false,
        audioRequiresImage: true,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-albireo",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-albireo",
        priority: 75,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["480p", "720p", "1080p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 10,
        supportsFrames: false,
        supportsOfficialParams: false,
        audioRequiresImage: true,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-omni",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-omni",
        priority: 70,
        minSeconds: 4,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 10,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-schedar",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-schedar",
        priority: 66,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-shaula",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-shaula",
        priority: 65,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-coke",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance2.5 coke",
        priority: 64,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_5,
        maxImages: 30,
        maxVideos: 10,
        maxAudios: 10,
        supportsFrames: false,
        supportsOfficialParams: false,
        supportsRealHuman: true,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-hamal",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-hamal",
        priority: 60,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-vega",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-vega",
        priority: 55,
        minSeconds: 4,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_AUTO,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
        minSecondsWhenHeavyRef: 5,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-saiph",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-saiph",
        priority: 50,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["480p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-altair-gt",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-altair-GT",
        priority: 45,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 0,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-dubhe",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance-2.5-dubhe",
        priority: 40,
        minSeconds: 5,
        maxSeconds: 30,
        resolutions: ["720p"],
        ratios: RATIOS_6,
        maxImages: 30,
        maxVideos: 0,
        maxAudios: 10,
        supportsFrames: false,
        supportsOfficialParams: false,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-gt",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance 2.5-GT",
        priority: 30,
        minSeconds: 4,
        maxSeconds: 30,
        resolutions: ["480p", "720p", "1080p"],
        ratios: RATIOS_ADAPTIVE,
        maxImages: 30,
        maxVideos: 10,
        maxAudios: 10,
        maxTotalAssets: 50,
        supportsFrames: false,
        supportsOfficialParams: true,
    },
    {
        endpointId: "openai-fit#v1/videos/seedance-2-5-gt-pro",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "seedance 2.5-GT Pro",
        priority: 25,
        minSeconds: 4,
        maxSeconds: 30,
        allowAutoSeconds: true,
        resolutions: ["480p", "720p", "1080p"],
        ratios: RATIOS_ADAPTIVE,
        maxImages: 30,
        maxVideos: 10,
        maxAudios: 10,
        supportsFrames: true,
        supportsOfficialParams: true,
    },
    {
        endpointId: "openai-fit#v1/videos/doubao-seedance-2-5-gt",
        provider: "openai-fit",
        logicalModel: SEEDANCE_25_LOGICAL_MODEL,
        upstreamModel: "doubao-seedance-2.5-GT",
        priority: 20,
        minSeconds: 4,
        maxSeconds: 30,
        allowAutoSeconds: true,
        resolutions: ["480p", "720p", "1080p"],
        ratios: RATIOS_ADAPTIVE,
        maxImages: 30,
        maxVideos: 10,
        maxAudios: 10,
        supportsFrames: true,
        supportsOfficialParams: true,
    },
];

export interface RecommendOptions {
    provider?: string;
    excludeEndpoints?: string[];
    pricingProvider?: LivePricingProvider;
}

export interface RecommendedCandidate {
    endpoint_id: string;
    provider: string;
    logical_model: string;
    upstream_model: string;
    estimated_cost: number;
    price_source?: "live" | "static";
    currency: string;
    tier: number;
    priority: number;
    usage: Usage;
    native_input: RunInput;
}

export interface RejectedCandidate {
    endpoint_id: string;
    upstream_model: string;
    reason: string;
}

export interface RecommendResult {
    logical_model: string;
    candidates: RecommendedCandidate[];
    rejected: RejectedCandidate[];
}

export function findVariantRule(
    endpointId: string,
): VideoVariantRule | undefined {
    return VIDEO_VARIANT_RULES.find((r) => r.endpointId === endpointId);
}

/**
 * Translate a LinC UnifiedVideoInput into the exact wire-safe RunInput for a
 * specific openai.fit variant, rejecting any unsupported cross-field constraint.
 */
export function translateUnifiedVideoInput(
    rule: VideoVariantRule,
    req: UnifiedVideoInput,
): { ok: true; input: RunInput } | { ok: false; reason: string } {
    const prompt = (req.prompt ?? "").trim();
    if (prompt === "") {
        return { ok: false, reason: "prompt is required" };
    }

    const resolution = (req.resolution ?? "720p").trim().toLowerCase();
    if (!rule.resolutions.includes(resolution)) {
        return {
            ok: false,
            reason: `unsupported resolution ${resolution} (supports ${
                rule.resolutions.join("/")
            })`,
        };
    }

    const seconds = req.duration ?? 5;
    if (seconds === -1) {
        if (!rule.allowAutoSeconds) {
            return { ok: false, reason: "auto duration (-1) not supported" };
        }
    } else if (
        !Number.isInteger(seconds) || seconds < rule.minSeconds ||
        seconds > rule.maxSeconds
    ) {
        return {
            ok: false,
            reason:
                `duration ${seconds}s out of range [${rule.minSeconds}, ${rule.maxSeconds}]`,
        };
    }

    if (
        seconds !== -1 &&
        rule.allowedSeconds !== undefined &&
        !rule.allowedSeconds.includes(seconds)
    ) {
        return {
            ok: false,
            reason: `duration ${seconds}s not in allowed set [${
                rule.allowedSeconds.join(", ")
            }]`,
        };
    }
    const maxForRes = rule.maxSecondsByResolution?.[resolution];
    if (seconds !== -1 && maxForRes !== undefined && seconds > maxForRes) {
        return {
            ok: false,
            reason:
                `duration ${seconds}s exceeds max ${maxForRes}s for resolution ${resolution}`,
        };
    }

    const images = req.image_list ?? [];
    const videos = req.video_list ?? [];
    const audios = req.audio_list ?? [];

    let firstFrame: string | undefined;
    let lastFrame: string | undefined;
    const refImages: string[] = [];

    for (const img of images) {
        const url = (img.url ?? "").trim();
        if (url === "") continue;
        const role = (img.role ?? "reference_image").trim().toLowerCase();
        if (role === "first_frame") {
            if (firstFrame !== undefined) {
                return { ok: false, reason: "multiple first_frame images" };
            }
            firstFrame = url;
        } else if (role === "end_frame" || role === "last_frame") {
            if (lastFrame !== undefined) {
                return { ok: false, reason: "multiple end_frame images" };
            }
            lastFrame = url;
        } else {
            refImages.push(url);
        }
    }

    const hasFrames = firstFrame !== undefined || lastFrame !== undefined;
    if (hasFrames && !rule.supportsFrames) {
        return {
            ok: false,
            reason: "first_frame/end_frame not supported by variant",
        };
    }
    if (
        (req.video_mode === "image_to_video" ||
            req.video_mode === "start_end_to_video") &&
        hasFrames && !rule.supportsFrames
    ) {
        return { ok: false, reason: `video_mode ${req.video_mode} requires frames` };
    }

    if (refImages.length > rule.maxImages) {
        return {
            ok: false,
            reason:
                `reference images ${refImages.length} exceeds max ${rule.maxImages}`,
        };
    }
    if (videos.length > rule.maxVideos) {
        return {
            ok: false,
            reason: rule.maxVideos === 0
                ? "reference videos not supported"
                : `reference videos ${videos.length} exceeds max ${rule.maxVideos}`,
        };
    }
    if (audios.length > rule.maxAudios) {
        return {
            ok: false,
            reason: rule.maxAudios === 0
                ? "reference audios not supported"
                : `reference audios ${audios.length} exceeds max ${rule.maxAudios}`,
        };
    }
    const totalAssets = refImages.length + videos.length + audios.length;
    if (
        rule.maxTotalAssets !== undefined && totalAssets > rule.maxTotalAssets
    ) {
        return {
            ok: false,
            reason:
                `total reference assets ${totalAssets} exceeds max ${rule.maxTotalAssets}`,
        };
    }
    if (rule.audioRequiresImage && audios.length > 0 && refImages.length === 0) {
        return {
            ok: false,
            reason: "audio references require at least 1 reference image",
        };
    }
    if (
        rule.audioRequiresVisual && audios.length > 0 &&
        refImages.length === 0 && videos.length === 0
    ) {
        return {
            ok: false,
            reason:
                "audio references require at least 1 reference image or video",
        };
    }
    if (
        rule.mediaRequiresImage && (videos.length > 0 || audios.length > 0) &&
        refImages.length === 0
    ) {
        return {
            ok: false,
            reason:
                "video/audio references require at least 1 reference image",
        };
    }
    if (
        rule.minSecondsWhenHeavyRef !== undefined &&
        seconds !== -1 &&
        seconds < rule.minSecondsWhenHeavyRef &&
        (refImages.length > 9 || videos.length > 0 || audios.length > 0)
    ) {
        return {
            ok: false,
            reason:
                `duration must be >= ${rule.minSecondsWhenHeavyRef}s with >9 images or video/audio references`,
        };
    }

    if (req.generate_audio === false && !rule.supportsOfficialParams) {
        return {
            ok: false,
            reason: "disabling generate_audio not supported by variant",
        };
    }
    if (req.watermark !== undefined && !rule.supportsOfficialParams) {
        return { ok: false, reason: "watermark parameter not supported" };
    }

    let ratio = (req.aspect ?? "").trim();
    if (hasFrames && rule.ratios.includes("adaptive")) {
        ratio = "adaptive";
    }
    if (ratio === "") {
        ratio = rule.ratios.includes("adaptive")
            ? "adaptive"
            : rule.ratios.includes("16:9")
            ? "16:9"
            : rule.ratios[0];
    }
    if (!rule.ratios.includes(ratio)) {
        if (ratio === "adaptive" && rule.ratios.includes("auto")) {
            ratio = "auto";
        } else {
            return {
                ok: false,
                reason: `unsupported aspect ratio ${ratio}`,
            };
        }
    }

    const body: Record<string, Json> = {
        prompt,
        seconds,
        resolution,
        ratio,
    };
    if (refImages.length > 0) {
        body.image_urls = refImages;
    }
    if (videos.length > 0) {
        body.video_urls = videos.map((v) => v.url);
    }
    if (audios.length > 0) {
        body.audio_urls = audios;
    }
    if (firstFrame !== undefined) {
        body.first_frame = firstFrame;
    }
    if (lastFrame !== undefined) {
        body.last_frame = lastFrame;
    }
    if (rule.supportsOfficialParams) {
        if (req.generate_audio !== undefined) {
            body.generate_audio = req.generate_audio;
        }
        if (req.watermark !== undefined) {
            body.watermark = req.watermark;
        }
    }

    return { ok: true, input: { body } };
}

/**
 * Filter all candidate variants for a logical video model, run pure in-memory
 * schema validation + cost estimation via Monid Engine, and return candidates
 * sorted by lowest estimated procurement cost.
 */
export async function recommendVideoEndpoints(
    bundle: Bundle,
    req: UnifiedVideoInput,
    opts: RecommendOptions = {},
): Promise<RecommendResult> {
    const logicalModel = (req.model ?? "").trim();
    const excluded = new Set(opts.excludeEndpoints ?? []);
    const rules = VIDEO_VARIANT_RULES.filter((r) => {
        if (r.logicalModel !== logicalModel) return false;
        if (opts.provider && r.provider !== opts.provider) return false;
        return true;
    });

    const engine = new Engine({
        transport: {
            execute: () =>
                Promise.reject(new Error("recommend is pure — no IO allowed")),
        },
    });

    const candidates: RecommendedCandidate[] = [];
    const rejected: RejectedCandidate[] = [];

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
                reason: "endpoint not found in compiled bundle",
            });
            continue;
        }

        const translated = translateUnifiedVideoInput(rule, req);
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
            const usage = loaded.estimate(translated.input);
            let cost = Number((usage.credits.default ?? 0).toFixed(6));
            let priceSource: "live" | "static" = "static";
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
                    cost = live.costCny;
                    priceSource = "live";
                }
            }
            candidates.push({
                endpoint_id: rule.endpointId,
                provider: rule.provider,
                logical_model: rule.logicalModel,
                upstream_model: rule.upstreamModel,
                estimated_cost: cost,
                price_source: priceSource,
                currency: "CNY",
                tier: rule.tier ?? 1,
                priority: rule.priority,
                usage,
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
        if (a.tier !== b.tier) {
            return a.tier - b.tier;
        }
        if (a.estimated_cost !== b.estimated_cost) {
            return a.estimated_cost - b.estimated_cost;
        }
        if (a.priority !== b.priority) {
            return b.priority - a.priority;
        }
        return a.endpoint_id.localeCompare(b.endpoint_id);
    });

    return {
        logical_model: logicalModel,
        candidates,
        rejected,
    };
}
