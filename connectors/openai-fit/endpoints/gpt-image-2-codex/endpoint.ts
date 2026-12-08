import { defineEndpoint, type Json, Unit, UsageModelKind } from "@shared/core";
import { zOpenAiFitImageBody } from "../../schema/image.ts";

const zBody = zOpenAiFitImageBody.extend({
    images: zOpenAiFitImageBody.shape.images.unwrap().max(16).optional(),
});

export default defineEndpoint({
    meta: {
        displayName: "GPT Image 2 Codex (openai.fit)",
        summary:
            "Native Codex image-2 supporting 1K (CNY 0.12) and 2K (CNY 0.15).",
        description:
            "GPT Image 2 Codex via openai.fit — supports 1K and 2K image generation " +
            "(4K not supported). Quality 'xhigh' is recommended; pricing depends on size tier.",
        categories: ["image-generation"],
        notes: [
            "1K tier (auto, 1024x1024, 1024x1536, 1536x1024): CNY 0.12 per image.",
            "2K tier (other sizes): CNY 0.15 per image.",
            "Quality parameter (recommended: xhigh) does not affect price.",
        ],
    },
    endpoint: "/v1/images/gpt-image-2-codex",
    request: { method: "POST", path: "/v1/images/generations" },
    timeouts: { requestMs: 180_000, runMs: 240_000 },
    input: {
        schema: { body: zBody },
        toRequest: ({ data, utils }) => ({
            ...data.input,
            body: utils.json.merge((data.input.body ?? {}) as Record<string, Json>, {
                model: "gpt-image-2-codex",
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
                            model: "gpt-image-2-codex",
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
    usage: {
        model: {
            kind: UsageModelKind.COMPOSITE,
            components: {
                "1k": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.RESULT,
                    label: "1K image",
                    description: "CNY 0.12 per 1K image",
                    consumes: { credit: "default", amount: 0.12 },
                },
                "2k": {
                    kind: UsageModelKind.PER_UNIT,
                    unit: Unit.RESULT,
                    label: "2K image",
                    description: "CNY 0.15 per 2K image",
                    consumes: { credit: "default", amount: 0.15 },
                },
            },
        },
        estimate: ({ data }) => {
            const s = String(data.input.body.size ?? "auto").trim().toLowerCase();
            const is1k = s === "" || s === "auto" || s === "1024x1024" ||
                s === "1024x1536" || s === "1536x1024";
            return { counts: { [is1k ? "1k" : "2k"]: 1 } };
        },
        evidence: ({ data }) => {
            const s = String(data.input.body.size ?? "auto").trim().toLowerCase();
            const is1k = s === "" || s === "auto" || s === "1024x1024" ||
                s === "1024x1536" || s === "1536x1024";
            return { counts: { [is1k ? "1k" : "2k"]: 1 } };
        },
    },
});
