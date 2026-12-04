import { UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25AltairGtBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Altair GT (openai.fit)",
        summary: "Flat CNY 7.86/video, official chain 720p, 5-30s, up to 30 images.",
        description: "Seedance 2.5 Altair GT (openai.fit) \u2014 Flat CNY 7.86/video, official chain 720p, 5-30s, up to 30 images.",
        categories: ["video-generation"],
        notes: [
        "Flat CNY 7.86 per video on official chain at 720p (5-30s).",
        "Does not support reference video, audio, or first/last frames."
],
    },
    endpoint: "/v1/videos/seedance-2-5-altair-gt",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25AltairGtBody.extend({
                seconds: zSeedance25AltairGtBody.shape.seconds.unwrap().default(30),
                resolution: zSeedance25AltairGtBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25AltairGtBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-altair-GT",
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
