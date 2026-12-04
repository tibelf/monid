import { Unit, UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25AlbireoBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Albireo (openai.fit)",
        summary: "Per-second 480p/720p/1080p (CNY 0.43/0.65/1.15/s), 5-30s, img<=30, aud<=10.",
        description: "Seedance 2.5 Albireo (openai.fit) \u2014 Per-second 480p/720p/1080p (CNY 0.43/0.65/1.15/s), 5-30s, img<=30, aud<=10.",
        categories: ["video-generation"],
        notes: [
        "Per-second billing: 480p CNY 0.43/s, 720p CNY 0.65/s, 1080p CNY 1.15/s.",
        "Audio references require at least 1 reference image; does not support reference video or first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-albireo",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25AlbireoBody.extend({
                seconds: zSeedance25AlbireoBody.shape.seconds.unwrap().default(10),
                resolution: zSeedance25AlbireoBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25AlbireoBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-albireo",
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
                    description: "CNY 0.43 per second",
                    consumes: { credit: "default", amount: 0.43 },
                },
                "720p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "720p",
                    description: "CNY 0.65 per second",
                    consumes: { credit: "default", amount: 0.65 },
                },
                "1080p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "1080p",
                    description: "CNY 1.15 per second",
                    consumes: { credit: "default", amount: 1.15 },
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
