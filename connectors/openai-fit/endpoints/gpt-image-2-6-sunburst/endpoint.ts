import { defineEndpoint, type Json } from "@shared/core";
import { flatImageUsage, zOpenAiFitImageBody } from "../../schema/image.ts";

const zBody = zOpenAiFitImageBody.extend({
    images: zOpenAiFitImageBody.shape.images.unwrap().max(3).optional(),
});

export default defineEndpoint({
    meta: {
        displayName: "GPT Image 2.6 Sunburst (openai.fit)",
        summary:
            "GPT Image 2.6 Sunburst 1K-tier image generation and editing at CNY 0.12 per image.",
        description:
            "GPT Image 2.6 Sunburst via openai.fit — 1K-tier Codex route supporting text-to-image " +
            "and up to 3 reference images via /v1/images/edits at CNY 0.12 per image.",
        categories: ["image-generation"],
        notes: [
            "Flat rate CNY 0.12 per image; output is fixed 1K-tier (orientation controlled by prompt).",
            "Supports up to 3 reference images via /v1/images/edits.",
        ],
    },
    endpoint: "/v1/images/gpt-image-2-6-sunburst",
    request: { method: "POST", path: "/v1/images/generations" },
    timeouts: { requestMs: 180_000, runMs: 240_000 },
    input: {
        schema: { body: zBody },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge((data.input.body ?? {}) as Record<string, Json>, {
                model: "gpt-image-2.6-sunburst",
                n: 1,
            }),
        }),
    },
    lifecycle: {
        start: async ({ data, utils, logger }) => {
            const rawImages = data.input.body.images;
            const hasImages = Array.isArray(rawImages) && rawImages.length > 0;
            const res = hasImages
                ? await utils.http({
                    method: "POST",
                    path: "/v1/images/edits",
                    body: utils.json.merge(
                        data.input.body as Record<string, Json>,
                        {
                            model: "gpt-image-2.6-sunburst",
                            n: 1,
                            images: rawImages.map((item) =>
                                typeof item === "string"
                                    ? { image_url: item }
                                    : item
                            ),
                        },
                    ),
                })
                : await utils.request();

            if (res.status < 200 || res.status >= 300) {
                logger.warn("openai.fit image call non-2xx — returning as data", {
                    status: res.status,
                });
                return { kind: "COMPLETED", httpStatus: res.status, output: res.body };
            }
            const errMsg = utils.json.optionalGet(res.body, "$.error.message");
            if (typeof errMsg === "string" && errMsg !== "") {
                return {
                    kind: "COMPLETED",
                    httpStatus: 502,
                    providerHttpStatus: res.status,
                    output: res.body,
                };
            }
            return {
                kind: "COMPLETED",
                httpStatus: 200,
                providerHttpStatus: res.status,
                output: res.body,
            };
        },
    },
    usage: flatImageUsage(0.12, "CNY 0.12 per image (1K tier)"),
});
