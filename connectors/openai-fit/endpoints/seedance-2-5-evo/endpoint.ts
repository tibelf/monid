import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25EvoBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Evo (openai.fit)",
        summary: "Flat CNY 5.00/video, 720p, 4-30s, up to 30 images.",
        description: "Seedance 2.5 Evo (openai.fit) \u2014 Flat CNY 5.00/video, 720p, 4-30s, up to 30 images.",
        categories: ["video-generation"],
        notes: [
            "Flat CNY 5.00 per video at 720p for any integer duration 4-30s.",
            "Supports up to 30 reference images; does not support reference videos, reference audios, or first/last frames.",
        ],
    },
    endpoint: "/v1/videos/seedance-2-5-evo",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25EvoBody.extend({
                seconds: zSeedance25EvoBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25EvoBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25EvoBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance2.5-Evo",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "per video",
            description: "Flat CNY 5.00 per video",
            consumes: { credit: "default", amount: 5 },
        },
    },
});
