import { UsageModelKind } from "@shared/core";
import { z } from "zod";

export const zOpenAiFitImageQuality = z.enum([
    "auto",
    "low",
    "medium",
    "high",
    "xhigh",
]).meta({
    title: "Quality",
    description: "Image quality tier.",
});

export const zOpenAiFitImageResponseFormat = z.enum([
    "url",
    "b64_json",
]).meta({
    title: "Response format",
    description: "Image output format: 'url' or 'b64_json'.",
});

export const zOpenAiFitImageRef = z.union([
    z.string().trim().min(1),
    z.object({
        image_url: z.string().trim().min(1),
    }),
]);

export const zOpenAiFitImageBody = z.object({
    prompt: z.string().trim().min(1).meta({
        title: "Prompt",
        description: "Text prompt describing the image to generate or edit.",
    }),
    size: z.string().trim().min(1).optional().meta({
        title: "Size",
        description:
            "Target image size (e.g. '1024x1024', '2048x1152', '3840x2160', or 'auto').",
    }),
    quality: zOpenAiFitImageQuality.optional().meta({
        title: "Quality",
        description: "Image quality tier (auto, low, medium, high, xhigh).",
    }),
    n: z.number().int().min(1).max(1).optional().meta({
        title: "Count",
        description:
            "Number of images to generate per call (openai.fit GPT Image models produce 1 image per call).",
    }),
    response_format: zOpenAiFitImageResponseFormat.optional().meta({
        title: "Response format",
        description: "Output format: 'url' or 'b64_json'.",
    }),
    images: z.array(zOpenAiFitImageRef).optional().meta({
        title: "Reference images",
        description:
            "Optional reference images (HTTPS URLs or data:image base64) for image-to-image editing via /v1/images/edits.",
    }),
}).strict();

export function flatImageUsage(priceCny: number, description: string) {
    return {
        model: {
            kind: UsageModelKind.PER_CALL,
            label: "image",
            description,
            consumes: { credit: "default", amount: priceCny },
        },
    };
}
