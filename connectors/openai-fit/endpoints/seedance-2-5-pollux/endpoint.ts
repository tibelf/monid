import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25PolluxBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Pollux (openai.fit)",
        summary: "Flat CNY 6.43/video, 720p, 4-30s, multimodal (img<=30, vid<=10, aud<=10, total<=30).",
        description: "Seedance 2.5 Pollux (openai.fit) \u2014 Flat CNY 6.43/video, 720p, 4-30s, multimodal (img<=30, vid<=10, aud<=10, total<=30).",
        categories: ["video-generation"],
        notes: [
        "Flat CNY 6.43 per video at 720p.",
        "Combined reference images + videos + audios must be <= 30; audio references require at least 1 reference image.",
        "When using reference video, audio, or >9 reference images, seconds must be >= 5. Does not support first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-pollux",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25PolluxBody.extend({
                seconds: zSeedance25PolluxBody.shape.seconds.unwrap().default(15),
                resolution: zSeedance25PolluxBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25PolluxBody.shape.ratio.unwrap().default("9:16"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-pollux",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "per video",
            description: "Flat CNY 6.43 per video",
            consumes: { credit: "default", amount: 6.43 },
        },
    },
});
