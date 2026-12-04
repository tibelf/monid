import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25VegaBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Vega (openai.fit)",
        summary: "Flat CNY 7.86/video, 720p, 4-30s, ratio supports auto, up to 30 images.",
        description: "Seedance 2.5 Vega (openai.fit) \u2014 Flat CNY 7.86/video, 720p, 4-30s, ratio supports auto, up to 30 images.",
        categories: ["video-generation"],
        notes: [
        "Flat CNY 7.86 per video at 720p (4-30s). When >9 reference images are provided, seconds must be >= 5.",
        "Does not support reference video, audio, or first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-vega",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25VegaBody.extend({
                seconds: zSeedance25VegaBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25VegaBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25VegaBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-vega",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "per video",
            description: "Flat CNY 7.86 per video",
            consumes: { credit: "default", amount: 7.86 },
        },
    },
});
