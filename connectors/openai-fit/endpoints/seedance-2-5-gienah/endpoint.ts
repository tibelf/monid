import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25GienahBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Gienah (openai.fit)",
        summary: "Flat CNY 5.80/video, 720p, 5-30s, up to 30 images, 10 videos, 10 audios.",
        description: "Seedance 2.5 Gienah (openai.fit) \u2014 Flat CNY 5.80/video, 720p, 5-30s, up to 30 images, 10 videos, 10 audios.",
        categories: ["video-generation"],
        notes: [
            "Flat CNY 5.80 per video at 720p (5-30s).",
            "Reference videos and audios require at least 1 reference image. Does not support first/last frames.",
        ],
    },
    endpoint: "/v1/videos/seedance-2-5-gienah",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25GienahBody.extend({
                seconds: zSeedance25GienahBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25GienahBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25GienahBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-gienah",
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
