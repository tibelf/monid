import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25DubheBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Dubhe (openai.fit)",
        summary: "Flat CNY 9.90/video, 720p, 5-30s, up to 30 images and 10 audios.",
        description: "Seedance 2.5 Dubhe (openai.fit) \u2014 Flat CNY 9.90/video, 720p, 5-30s, up to 30 images and 10 audios.",
        categories: ["video-generation"],
        notes: [
        "Flat CNY 9.90 per video at 720p (5-30s).",
        "Does not support reference videos, first/last frames, or extra fields like duration/size/seed."
],
    },
    endpoint: "/v1/videos/seedance-2-5-dubhe",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25DubheBody.extend({
                seconds: zSeedance25DubheBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25DubheBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25DubheBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-dubhe",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "per video",
            description: "Flat CNY 9.90 per video",
            consumes: { credit: "default", amount: 9.9 },
        },
    },
});
