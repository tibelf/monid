import { Unit, UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25GtProBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 GT Pro (openai.fit)",
        summary: "Official Ark chain per-second 480p/720p/1080p, 4-30s/auto, first/last frames + full multimodal.",
        description: "Seedance 2.5 GT Pro (openai.fit) \u2014 Official Ark chain per-second 480p/720p/1080p, 4-30s/auto, first/last frames + full multimodal.",
        categories: ["video-generation"],
        notes: [
        "Official Ark chain with full capabilities: 480p/720p/1080p, first_frame/last_frame, full multimodal references, auto duration (-1).",
        "With reference video, billable seconds >= ceil(seconds * 5/3) at the reference-video per-second rate."
],
    },
    endpoint: "/v1/videos/seedance-2-5-gt-pro",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25GtProBody.extend({
                seconds: zSeedance25GtProBody.shape.seconds.unwrap().default(5),
                resolution: zSeedance25GtProBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25GtProBody.shape.ratio.unwrap().default("adaptive"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance 2.5-GT Pro",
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
                    description: "CNY 0.4909 per second",
                    consumes: { credit: "default", amount: 0.4909 },
                },
                "480p_with_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "480p + reference video",
                    description: "CNY 0.2946 per second",
                    consumes: { credit: "default", amount: 0.2946 },
                },
                "720p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "720p",
                    description: "CNY 1.1038 per second",
                    consumes: { credit: "default", amount: 1.1038 },
                },
                "720p_with_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "720p + reference video",
                    description: "CNY 0.6623 per second",
                    consumes: { credit: "default", amount: 0.6623 },
                },
                "1080p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "1080p",
                    description: "CNY 2.7318 per second",
                    consumes: { credit: "default", amount: 2.7318 },
                },
                "1080p_with_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "1080p + reference video",
                    description: "CNY 1.632 per second",
                    consumes: { credit: "default", amount: 1.632 },
                },
            },
        },
        estimate: ({ data }) => {
            const body = data.input.body;
            const baseSec = body.seconds === -1 ? 30 : body.seconds;
            const hasVideo = Array.isArray(body.video_urls) && body.video_urls.length > 0;
            const sec = hasVideo ? Math.ceil(baseSec * 5 / 3) : baseSec;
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
            const baseSec = body.seconds === -1 ? 30 : body.seconds;
            const hasVideo = Array.isArray(body.video_urls) && body.video_urls.length > 0;
            const sec = hasVideo ? Math.ceil(baseSec * 5 / 3) : baseSec;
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
