import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25AtriaBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Atria (openai.fit)",
        summary: "Flat CNY 5.80/video, 720p, 4-30s, up to 30 images.",
        description: "Seedance 2.5 Atria (openai.fit) \u2014 Flat CNY 5.80/video, 720p, 4-30s, up to 30 images.",
        categories: ["video-generation"],
        notes: [
            "Flat CNY 5.80 per video at 720p (4-30s).",
            "Supports up to 30 reference images; does not support reference videos, reference audios, or first/last frames.",
        ],
    },
    endpoint: "/v1/videos/seedance-2-5-atria",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25AtriaBody.extend({
                seconds: zSeedance25AtriaBody.shape.seconds.unwrap().default(15),
                resolution: zSeedance25AtriaBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25AtriaBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-atria",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "per video",
            description: "Flat CNY 5.80 per video",
            consumes: { credit: "default", amount: 5.8 },
        },
    },
});
