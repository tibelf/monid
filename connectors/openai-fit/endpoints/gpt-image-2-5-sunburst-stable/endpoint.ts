import { defineEndpoint, type Json } from "@shared/core";
import { flatImageUsage, zOpenAiFitImageBody } from "../../schema/image.ts";

const zBody = zOpenAiFitImageBody.extend({
    images: zOpenAiFitImageBody.shape.images.unwrap().max(10).optional(),
});

export default defineEndpoint({
    meta: {
        displayName: "GPT Image 2.5 Sunburst Stable (openai.fit)",
        summary:
            "Quality-first stable GPT Image 2.5 (1K/2K/4K, up to 10 ref images) at CNY 0.10 per image.",
        description:
            "GPT Image 2.5 Sunburst Stable via openai.fit — quality-optimized stable tier " +
            "supporting 1K, 2K, and 4K sizes and up to 10 reference images at CNY 0.10 per image.",
        categories: ["image-generation"],
        notes: [
            "Flat rate CNY 0.10 per image across 1K, 2K, and 4K sizes.",
            "Supports up to 10 reference images via /v1/images/edits.",
        ],
    },
    endpoint: "/v1/images/gpt-image-2-5-sunburst-stable",
    request: { method: "POST", path: "/v1/images/generations" },
    timeouts: { requestMs: 180_000, runMs: 240_000 },
    input: {
        schema: { body: zBody },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge((data.input.body ?? {}) as Record<string, Json>, {
                model: "gpt-image-2.5-sunburst-stable",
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
                            model: "gpt-image-2.5-sunburst-stable",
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
    usage: flatImageUsage(0.1, "CNY 0.10 per image (stable, up to 4K)"),
});
