import { Unit, UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25OmniBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Omni (openai.fit)",
        summary: "720p per-second (CNY 0.786/s), 4-30s, up to 30 images and 10 audios.",
        description: "Seedance 2.5 Omni (openai.fit) \u2014 720p per-second (CNY 0.786/s), 4-30s, up to 30 images and 10 audios.",
        categories: ["video-generation"],
        notes: [
        "Billed CNY 0.786/second at 720p (4-30s).",
        "Does not support reference videos or first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-omni",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25OmniBody.extend({
                seconds: zSeedance25OmniBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25OmniBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25OmniBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-omni",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_UNIT,
            unit: Unit.SECOND,
            label: "720p",
            description: "CNY 0.786 per second",
            consumes: { credit: "default", amount: 0.786 },
        },
        estimate: ({ data }) => ({
            counts: { SECOND: data.input.body.seconds },
        }),
        evidence: ({ data }) => ({
            counts: { SECOND: data.input.body.seconds },
        }),
    },
});
