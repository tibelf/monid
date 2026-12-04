import { Unit, UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25MirfakBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Mirfak (openai.fit)",
        summary: "480p per-second (CNY 0.33/s), 5-30s, up to 30 images.",
        description: "Seedance 2.5 Mirfak (openai.fit) \u2014 480p per-second (CNY 0.33/s), 5-30s, up to 30 images.",
        categories: ["video-generation"],
        notes: [
        "Fixed 480p at CNY 0.33/second (5-30s).",
        "Does not support reference video, audio, or first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-mirfak",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25MirfakBody.extend({
                seconds: zSeedance25MirfakBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25MirfakBody.shape.resolution.unwrap().default("480p"),
                ratio: zSeedance25MirfakBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-mirfak",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_UNIT,
            unit: Unit.SECOND,
            label: "480p",
            description: "CNY 0.33 per second",
            consumes: { credit: "default", amount: 0.33 },
        },
        estimate: ({ data }) => ({
            counts: { SECOND: data.input.body.seconds },
        }),
        evidence: ({ data }) => ({
            counts: { SECOND: data.input.body.seconds },
        }),
    },
});
