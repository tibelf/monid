import { defineEndpoint, Unit, UsageModelKind } from "@shared/core";
import { zSeedance25ChovyBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Chovy (openai.fit)",
        summary: "720p per-second (CNY 0.48/s), 5-30s, up to 30 images and 10 audios.",
        description: "Seedance 2.5 Chovy (openai.fit) — 720p per-second (CNY 0.48/s), 5-30s, up to 30 images and 10 audios.",
        categories: ["video-generation"],
        notes: [
            "Billed CNY 0.48/second at 720p (5-30s).",
            "Audio references require at least 1 reference image; does not support reference video or first/last frames.",
        ],
    },
    endpoint: "/v1/videos/seedance-2-5-chovy",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25ChovyBody.extend({
                seconds: zSeedance25ChovyBody.shape.seconds.unwrap().default(5),
                resolution: zSeedance25ChovyBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25ChovyBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance2.5 Chovy",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_UNIT,
            unit: Unit.SECOND,
            label: "720p",
            description: "CNY 0.48 per second",
            consumes: { credit: "default", amount: 0.48 },
        },
        estimate: ({ data }) => ({
            counts: { SECOND: data.input.body.seconds },
        }),
        evidence: ({ data }) => ({
            counts: { SECOND: data.input.body.seconds },
        }),
    },
});
