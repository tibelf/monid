import { Unit, UsageModelKind, defineEndpoint } from "@shared/core";
import { zDoubaoSeedance25GtBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Doubao Seedance 2.5 GT (openai.fit)",
        summary: "Official Ark chain at 73% token list price, 480p/720p/1080p, 4-30s/auto, first/last frames + full multimodal.",
        description: "Doubao Seedance 2.5 GT (openai.fit) \u2014 Official Ark chain at 73% token list price, 480p/720p/1080p, 4-30s/auto, first/last frames + full multimodal.",
        categories: ["video-generation"],
        notes: [
        "Official Ark chain billed by actual completion_tokens at 73% of Ark CNY list price.",
        "Full capabilities: 480p/720p/1080p, first_frame/last_frame, up to 30 images / 10 videos / 10 audios, auto duration (-1)."
],
    },
    endpoint: "/v1/videos/doubao-seedance-2-5-gt",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zDoubaoSeedance25GtBody.extend({
                seconds: zDoubaoSeedance25GtBody.shape.seconds.unwrap().default(5),
                resolution: zDoubaoSeedance25GtBody.shape.resolution.unwrap().default("720p"),
                ratio: zDoubaoSeedance25GtBody.shape.ratio.unwrap().default("adaptive"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "doubao-seedance-2.5-GT",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.COMPOSITE,
            components: {
                "480p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.TOKEN,
                    label: "480p",
                    description: "CNY 51.10 per 1M tokens",
                    consumes: { credit: "default", amount: 5.11e-05 },
                },
                "480p_with_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.TOKEN,
                    label: "480p + reference video",
                    description: "CNY 30.66 per 1M tokens",
                    consumes: { credit: "default", amount: 3.066e-05 },
                },
                "720p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.TOKEN,
                    label: "720p",
                    description: "CNY 51.10 per 1M tokens",
                    consumes: { credit: "default", amount: 5.11e-05 },
                },
                "720p_with_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.TOKEN,
                    label: "720p + reference video",
                    description: "CNY 30.66 per 1M tokens",
                    consumes: { credit: "default", amount: 3.066e-05 },
                },
                "1080p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.TOKEN,
                    label: "1080p",
                    description: "CNY 56.21 per 1M tokens",
                    consumes: { credit: "default", amount: 5.621e-05 },
                },
                "1080p_with_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.TOKEN,
                    label: "1080p + reference video",
                    description: "CNY 33.58 per 1M tokens",
                    consumes: { credit: "default", amount: 3.358e-05 },
                },
            },
        },
        estimate: ({ data }) => {
            const body = data.input.body;
            const dims = {
                "480p": {
                    "16:9": [864, 496],
                    "4:3": [752, 560],
                    "1:1": [640, 640],
                    "3:4": [560, 752],
                    "9:16": [496, 864],
                    "21:9": [992, 432],
                },
                "720p": {
                    "16:9": [1280, 720],
                    "4:3": [1112, 834],
                    "1:1": [960, 960],
                    "3:4": [834, 1112],
                    "9:16": [720, 1280],
                    "21:9": [1470, 630],
                },
                "1080p": {
                    "16:9": [1920, 1080],
                    "4:3": [1664, 1248],
                    "1:1": [1440, 1440],
                    "3:4": [1248, 1664],
                    "9:16": [1080, 1920],
                    "21:9": [2206, 946],
                },
            };
            const ratio = body.ratio === "adaptive" ? "16:9" : body.ratio;
            const size = dims[body.resolution][ratio];
            const baseSec = body.seconds === -1 ? 30 : body.seconds;
            const hasVideo = Array.isArray(body.video_urls) && body.video_urls.length > 0;
            const sec = hasVideo ? baseSec * 5 / 3 : baseSec;
            const tokens = Math.round(size[0] * size[1] * 24 * sec / 1024);
            const key = !hasVideo
                ? body.resolution
                : body.resolution === "480p"
                ? "480p_with_video"
                : body.resolution === "720p"
                ? "720p_with_video"
                : "1080p_with_video";
            return { counts: { [key]: tokens } };
        },
        evidence: ({ data, utils, logger }) => {
            const tokens = utils.json.optionalNum(
                data.output,
                "$.usage.completion_tokens",
            );
            if (tokens === undefined) {
                logger.warn("openai.fit ark task settled without usage tokens");
                return { counts: {} };
            }
            const body = data.input.body;
            const hasVideo = Array.isArray(body.video_urls) && body.video_urls.length > 0;
            const key = !hasVideo
                ? body.resolution
                : body.resolution === "480p"
                ? "480p_with_video"
                : body.resolution === "720p"
                ? "720p_with_video"
                : "1080p_with_video";
            return { counts: { [key]: tokens } };
        },
    },
});
