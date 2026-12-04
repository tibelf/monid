import { Unit, UsageModelKind, defineEndpoint } from "@shared/core";
import { zSeedance25AliothBody } from "./schema/inputs.ts";

export default defineEndpoint({
    meta: {
        displayName: "Seedance 2.5 Alioth (openai.fit)",
        summary: "Per-second 480p/720p/1080p/4k (CNY 0.34/0.54/2.67/3.34/s), 4-30s, up to 30 images, 10 videos, 10 audios.",
        description: "Seedance 2.5 Alioth (openai.fit) \u2014 Per-second 480p/720p/1080p/4k (CNY 0.34/0.54/2.67/3.34/s), 4-30s, up to 30 images, 10 videos, 10 audios.",
        categories: ["video-generation"],
        notes: [
        "Per-second billing: 480p CNY 0.34/s, 720p CNY 0.54/s, 1080p CNY 2.67/s, 4k CNY 3.34/s; plus reference video seconds (480p 0.27/s, 720p 0.48/s, 1080p 2.67/s, 4k 3.34/s).",
        "Does not support first/last frames or extra fields like duration/size/seed."
],
    },
    endpoint: "/v1/videos/seedance-2-5-alioth",
    request: { method: "POST", path: "/v1/videos" },
    input: {
        schema: {
            body: zSeedance25AliothBody.extend({
                seconds: zSeedance25AliothBody.shape.seconds.unwrap().default(10),
                resolution: zSeedance25AliothBody.shape.resolution.unwrap().default("720p"),
                ratio: zSeedance25AliothBody.shape.ratio.unwrap().default("16:9"),
            }),
        },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge(data.input.body ?? {}, {
                model: "seedance-2.5-alioth",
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
                    description: "CNY 0.34 per second",
                    consumes: { credit: "default", amount: 0.34 },
                },
                "720p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "720p",
                    description: "CNY 0.54 per second",
                    consumes: { credit: "default", amount: 0.54 },
                },
                "1080p": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "1080p",
                    description: "CNY 2.67 per second",
                    consumes: { credit: "default", amount: 2.67 },
                },
                "4k": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "4k",
                    description: "CNY 3.34 per second",
                    consumes: { credit: "default", amount: 3.34 },
                },
                "480p_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "480p ref video",
                    description: "CNY 0.27 per ref video second",
                    consumes: { credit: "default", amount: 0.27 },
                },
                "720p_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "720p ref video",
                    description: "CNY 0.48 per ref video second",
                    consumes: { credit: "default", amount: 0.48 },
                },
                "1080p_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "1080p ref video",
                    description: "CNY 2.67 per ref video second",
                    consumes: { credit: "default", amount: 2.67 },
                },
                "4k_video": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.SECOND,
                    label: "4k ref video",
                    description: "CNY 3.34 per ref video second",
                    consumes: { credit: "default", amount: 3.34 },
                },
            },
        },
        estimate: ({ data }) => {
            const body = data.input.body;
            const counts: Record<string, number> = {
                [body.resolution]: body.seconds,
            };
            if (Array.isArray(body.video_urls) && body.video_urls.length > 0) {
                counts[`${body.resolution}_video`] = 15;
            }
            return { counts };
        },
        evidence: ({ data, utils }) => {
            const body = data.input.body;
            const counts: Record<string, number> = {
                [body.resolution]: body.seconds,
            };
            const refSec = utils.json.optionalNum(
                data.output,
                "$.usage.reference_video_seconds",
            );
            if (refSec !== undefined && refSec > 0) {
                counts[`${body.resolution}_video`] = refSec;
            }
            return { counts };
        },
    },
});
