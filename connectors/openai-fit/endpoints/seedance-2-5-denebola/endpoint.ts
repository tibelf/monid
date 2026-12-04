import { Unit, UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25DenebolaBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Denebola (openai.fit)",
        summary: "Per-second 480p/720p (CNY 0.23/0.38/s), 4-30s, up to 9 images, 3 videos, 3 audios.",
        description: "Seedance 2.5 Denebola (openai.fit) \u2014 Per-second 480p/720p (CNY 0.23/0.38/s), 4-30s, up to 9 images, 3 videos, 3 audios.",
        categories: ["video-generation"],
        notes: [
            "Per-second billing: 480p CNY 0.23/s, 720p CNY 0.38/s regardless of reference asset count.",
            "Supports 5 aspect ratios (no 21:9), up to 9 images, 3 videos, and 3 audios (audio requires at least 1 image or video). No first/last frames.",
        ],
    },
    endpoint: "/v1/videos/seedance-2-5-denebola",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25DenebolaBody.extend({
                seconds: zSeedance25DenebolaBody.shape.seconds.unwrap().default(10),
                resolution: zSeedance25DenebolaBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25DenebolaBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-denebola",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.COMPOSITE,
            components: {
                "480p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "480p",
                    description: "CNY 0.23 per second",
                    consumes: { credit: "default", amount: 0.23 },
                },
                "720p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "720p",
                    description: "CNY 0.38 per second",
                    consumes: { credit: "default", amount: 0.38 },
                },
            },
        },
        estimate: ({ data }) => ({
            counts: { [data.input.body.resolution]: data.input.body.seconds },
        }),
        evidence: ({ data }) => ({
            counts: { [data.input.body.resolution]: data.input.body.seconds },
        }),
    },
});
