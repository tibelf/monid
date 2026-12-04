import { defineEndpoint, UsageModelKind } from "@shared/core";
import { zSeedance25TtBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 TT (openai.fit)",
        summary: "Flat CNY 5.00/video, 480p (<=20s) / 720p (<=9s), multimodal (img<=30, vid<=10, aud<=10).",
        description: "Seedance 2.5 TT (openai.fit) — Flat CNY 5.00/video, 480p max 20s / 720p max 9s, discrete durations, multimodal.",
        categories: ["video-generation"],
        notes: [
            "Flat CNY 5.00 per video across 480p and 720p.",
            "Only supports discrete seconds: 4, 5, 6, 8, 9, 10, 12, 15, 20; 720p max 9s, 480p max 20s. Does not support first/last frames.",
        ],
    },
    endpoint: "/v1/videos/seedance-2-5-tt",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25TtBody.extend({
                seconds: zSeedance25TtBody.shape.seconds.unwrap().default(9),
                resolution: zSeedance25TtBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25TtBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-tt",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "per video",
            description: "Flat CNY 5.00 per video",
            consumes: { credit: "default", amount: 5.0 },
        },
    },
});
