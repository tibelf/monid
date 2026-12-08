import { defineEndpoint, type Json } from "@shared/core";
import { flatImageUsage, zOpenAiFitImageBody } from "../../schema/image.ts";

const zBody = zOpenAiFitImageBody.extend({
    images: zOpenAiFitImageBody.shape.images.unwrap().max(20).optional(),
});

export default defineEndpoint({
    meta: {
        displayName: "GPT Image 2.5 Sunburst (openai.fit)",
        summary:
            "High-precision GPT Image 2.5 up to 4K with up to 20 reference images at CNY 0.05 per image.",
        description:
            "GPT Image 2.5 Sunburst via openai.fit — supports text-to-image and image editing " +
            "with up to 20 reference images and resolutions up to 4K (3840x2160 / 2160x3840) at CNY 0.05.",
        categories: ["image-generation"],
        notes: [
            "Flat rate CNY 0.05 per image across 1K, 2K, and 4K sizes.",
            "Supports up to 20 reference images via /v1/images/edits.",
        ],
    },
    endpoint: "/v1/images/gpt-image-2-5-sunburst",
    request: { method: "POST", path: "/v1/images/generations" },
    timeouts: { requestMs: 180_000, runMs: 240_000 },
    input: {
        schema: { body: zBody },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge((data.input.body ?? {}) as Record<string, Json>, {
                model: "gpt-image-2.5-sunburst",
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
                            model: "gpt-image-2.5-sunburst",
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
    usage: flatImageUsage(0.05, "CNY 0.05 per image (up to 4K)"),
});
