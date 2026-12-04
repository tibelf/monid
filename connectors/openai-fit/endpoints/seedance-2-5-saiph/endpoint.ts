import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25SaiphBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Saiph (openai.fit)",
        summary: "Flat CNY 7.86/video, 480p, 5-30s, up to 30 images.",
        description: "Seedance 2.5 Saiph (openai.fit) \u2014 Flat CNY 7.86/video, 480p, 5-30s, up to 30 images.",
        categories: ["video-generation"],
        notes: [
        "Flat CNY 7.86 per video at 480p (5-30s).",
        "Does not support reference video, audio, or first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-saiph",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25SaiphBody.extend({
                seconds: zSeedance25SaiphBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25SaiphBody.shape.resolution.unwrap().default("480p"),
                ratio: zSeedance25SaiphBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-saiph",
            }),
        }),
    },
    usage: {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "per video",
            description: "Flat CNY 7.86 per video",
            consumes: { credit: "default", amount: 7.86 },
        },
    },
});
