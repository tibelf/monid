import { defineEndpoint, type Json } from "@shared/core";
import { flatImageUsage, zOpenAiFitImageBody } from "../../schema/image.ts";

const zBody = zOpenAiFitImageBody.extend({
    images: zOpenAiFitImageBody.shape.images.unwrap().max(16).optional(),
});

export default defineEndpoint({
    meta: {
        displayName: "GPT Image 2 (openai.fit)",
        summary:
            "1K-tier image generation and editing at CNY 0.025 per image.",
        description:
            "GPT Image 2 via openai.fit — generates or edits 1K-tier images " +
            "(e.g. 1024x1024, 1024x1536, 941x1672) at a flat CNY 0.025 per image.",
        categories: ["image-generation"],
        notes: [
            "Flat rate CNY 0.025 per image regardless of size or quality.",
            "Maximum output resolution is 1K-tier; 2K/4K requests are downscaled to 1K.",
        ],
    },
    endpoint: "/v1/images/gpt-image-2",
    request: { method: "POST", path: "/v1/images/generations" },
    timeouts: { requestMs: 180_000, runMs: 240_000 },
    input: {
        schema: { body: zBody },
        toRequest: ({ data, utils }) => {
            const raw = (data.input.body ?? {}) as Record<string, Json>;
            const merged = utils.json.merge(raw, {
                model: "gpt-image-2",
                n: 1,
            });
            return { ...data.input, body: merged };
        },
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
                            model: "gpt-image-2",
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
    usage: flatImageUsage(0.025, "CNY 0.025 per image (1K tier)"),
});
