import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25MerakBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Merak (openai.fit)",
        summary: "Flat CNY 7.34/video, 720p, 4-30s, up to 10 images and 5 audios.",
        description: "Seedance 2.5 Merak (openai.fit) \u2014 Flat CNY 7.34/video, 720p, 4-30s, up to 10 images and 5 audios.",
        categories: ["video-generation"],
        notes: [
        "Flat CNY 7.34 per video at 720p (4-30s).",
        "Does not support reference videos or first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-merak",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25MerakBody.extend({
                seconds: zSeedance25MerakBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25MerakBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25MerakBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-merak",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "per video",
            description: "Flat CNY 7.34 per video",
            consumes: { credit: "default", amount: 7.34 },
        },
    },
});
