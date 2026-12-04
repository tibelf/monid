import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25CokeBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Coke (openai.fit)",
        summary: "Flat CNY 7.00/video, 720p, 5-30s, supports real-human reference images, multimodal.",
        description: "Seedance 2.5 Coke (openai.fit) \u2014 Flat CNY 7.00/video, 720p, 5-30s, supports real-human reference images, multimodal.",
        categories: ["video-generation"],
        notes: [
        "Flat CNY 7.00 per video at 720p (5-30s). Supports real-human reference images.",
        "Aspect ratios limited to 16:9, 9:16, 4:3, 3:4, 1:1 (no 21:9). Does not support first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-coke",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25CokeBody.extend({
                seconds: zSeedance25CokeBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25CokeBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25CokeBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance2.5 coke",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "per video",
            description: "Flat CNY 7.00 per video",
            consumes: { credit: "default", amount: 7.0 },
        },
    },
});
