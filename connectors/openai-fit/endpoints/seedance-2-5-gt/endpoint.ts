import { Unit, UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25GtBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 GT (openai.fit)",
        summary: "Per-second 480p/720p/1080p (1.5x with reference video), 4-30s, full multimodal (total<=50).",
        description: "Seedance 2.5 GT (openai.fit) \u2014 Per-second 480p/720p/1080p (1.5x with reference video), 4-30s, full multimodal (total<=50).",
        categories: ["video-generation"],
        notes: [
        "Per-second billing across 480p/720p/1080p; 1.5x per-second rate when reference videos are present.",
        "Supports up to 30 images, 10 videos, 10 audios (total <= 50), audio-only reference, generate_audio, watermark, output_format."
],
    },
    endpoint: "/v1/videos/seedance-2-5-gt",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25GtBody.extend({
                seconds: zSeedance25GtBody.shape.seconds.unwrap().default(5),
                resolution: zSeedance25GtBody.shape.resolution.unwrap().default("480p"),
                ratio: zSeedance25GtBody.shape.ratio.unwrap().default("adaptive"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance 2.5-GT",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.COMPOSITE,
            components: {
                "480p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "480p",
                    description: "CNY 0.5155 per second",
                    consumes: { credit: "default", amount: 0.5155 },
                },
                "480p_with_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "480p + reference video",
                    description: "CNY 0.7732 per second",
                    consumes: { credit: "default", amount: 0.7732 },
                },
                "720p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "720p",
                    description: "CNY 0.9736 per second",
                    consumes: { credit: "default", amount: 0.9736 },
                },
                "720p_with_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "720p + reference video",
                    description: "CNY 1.4605 per second",
                    consumes: { credit: "default", amount: 1.4605 },
                },
                "1080p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "1080p",
                    description: "CNY 2.1764 per second",
                    consumes: { credit: "default", amount: 2.1764 },
                },
                "1080p_with_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "1080p + reference video",
                    description: "CNY 3.2645 per second",
                    consumes: { credit: "default", amount: 3.2645 },
                },
            },
        },
        estimate: ({ data }) => {
            const body = data.input.body;
            const baseSec = body.seconds;
            const hasVideo = Array.isArray(body.video_urls) && body.video_urls.length > 0;
            const sec = hasVideo ? baseSec : baseSec;
            const key = !hasVideo
                ? body.resolution
                : body.resolution === "480p"
                ? "480p_with_video"
                : body.resolution === "720p"
                ? "720p_with_video"
                : "1080p_with_video";
            return { counts: { [key]: sec } };
        },
        evidence: ({ data }) => {
            const body = data.input.body;
            const baseSec = body.seconds;
            const hasVideo = Array.isArray(body.video_urls) && body.video_urls.length > 0;
            const sec = hasVideo ? baseSec : baseSec;
            const key = !hasVideo
                ? body.resolution
                : body.resolution === "480p"
                ? "480p_with_video"
                : body.resolution === "720p"
                ? "720p_with_video"
                : "1080p_with_video";
            return { counts: { [key]: sec } };
        },
    },
});
