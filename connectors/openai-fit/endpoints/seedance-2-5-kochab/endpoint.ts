import { Unit, UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25KochabBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Kochab (openai.fit)",
        summary: "Per-second 480p/720p/1080p (CNY 0.26/0.43/1.00/s), 4-30s, up to 30 images.",
        description: "Seedance 2.5 Kochab (openai.fit) \u2014 Per-second 480p/720p/1080p (CNY 0.26/0.43/1.00/s), 4-30s, up to 30 images.",
        categories: ["video-generation"],
        notes: [
        "Per-second billing: 480p CNY 0.26/s, 720p CNY 0.43/s, 1080p CNY 1.00/s.",
        "Supports up to 30 reference images; does not support reference video, audio, or first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-kochab",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25KochabBody.extend({
                seconds: zSeedance25KochabBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25KochabBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25KochabBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-kochab",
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
                    description: "CNY 0.26 per second",
                    consumes: { credit: "default", amount: 0.26 },
                },
                "720p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "720p",
                    description: "CNY 0.43 per second",
                    consumes: { credit: "default", amount: 0.43 },
                },
                "1080p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "1080p",
                    description: "CNY 1.0 per second",
                    consumes: { credit: "default", amount: 1.0 },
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
