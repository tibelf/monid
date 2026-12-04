import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25ShaulaBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Shaula (openai.fit)",
        summary: "Flat CNY 7.00/video, 720p, 5-30s, up to 30 images.",
        description: "Seedance 2.5 Shaula (openai.fit) \u2014 Flat CNY 7.00/video, 720p, 5-30s, up to 30 images.",
        categories: ["video-generation"],
        notes: [
        "Flat CNY 7.00 per video at 720p (5-30s).",
        "Does not support reference video, audio, or first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-shaula",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25ShaulaBody.extend({
                seconds: zSeedance25ShaulaBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25ShaulaBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25ShaulaBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-shaula",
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
