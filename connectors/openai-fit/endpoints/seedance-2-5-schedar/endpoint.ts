import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25SchedarBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Schedar (openai.fit)",
        summary: "Flat CNY 6.50/video, 720p, 5-30s, up to 30 images.",
        description: "Seedance 2.5 Schedar (openai.fit) \u2014 Flat CNY 6.50/video, 720p, 5-30s, up to 30 images.",
        categories: ["video-generation"],
        notes: [
            "Flat CNY 6.50 per video at 720p (5-30s).",
            "Supports up to 30 reference images; does not support reference videos, reference audios, or first/last frames.",
        ],
    },
    endpoint: "/v1/videos/seedance-2-5-schedar",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25SchedarBody.extend({
                seconds: zSeedance25SchedarBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25SchedarBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25SchedarBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-schedar",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "per video",
            description: "Flat CNY 6.50 per video",
            consumes: { credit: "default", amount: 6.5 },
        },
    },
});
