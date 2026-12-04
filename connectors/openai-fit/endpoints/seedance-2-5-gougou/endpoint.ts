import { defineEndpoint, UsageModelKind } from "@shared/core";
import { zSeedance25GougouBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 GouGou (openai.fit)",
        summary: "Flat CNY 5.00/video, 720p, discrete durations 4-30s, multimodal (img<=30, vid<=10, aud<=10).",
        description: "Seedance 2.5 GouGou (openai.fit) — Flat CNY 5.00/video, 720p, discrete durations 4/5/6/8/10/12/15/20/25/30s, multimodal.",
        categories: ["video-generation"],
        notes: [
            "Flat CNY 5.00 per video at 720p regardless of duration or reference assets.",
            "Only supports discrete seconds: 4, 5, 6, 8, 10, 12, 15, 20, 25, 30. Does not support first/last frames.",
        ],
    },
    endpoint: "/v1/videos/seedance-2-5-gougou",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25GougouBody.extend({
                seconds: zSeedance25GougouBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25GougouBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25GougouBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance2.5 GouGou",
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
