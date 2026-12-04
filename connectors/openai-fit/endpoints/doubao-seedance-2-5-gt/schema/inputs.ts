import { z } from "zod";
import { zMediaUrl, zPrompt, zRatioAdaptive, zUrlList } from "../../../schema/video.ts";

export const zDoubaoSeedance25GtBody = z.object({
    prompt: zPrompt,
    seconds: z.union([z.number().int().min(4).max(30), z.literal(-1)]).describe("Duration in seconds (4-30) or -1 for auto.").optional(),
    resolution: z.enum(["480p", "720p", "1080p"]).describe("Output resolution.").optional(),
    ratio: zRatioAdaptive.describe("Output aspect ratio.").optional(),
    image_urls: zUrlList(30, "Reference image URLs (max 30).").optional(),
    video_urls: zUrlList(10, "Reference video URLs (max 10).").optional(),
    audio_urls: zUrlList(10, "Reference audio URLs (max 10).").optional(),
    first_frame: zMediaUrl.describe("First frame image URL.").optional(),
    last_frame: zMediaUrl.describe("Last frame image URL.").optional(),
    generate_audio: z.boolean().describe("Whether to generate synchronized audio.").optional(),
    watermark: z.boolean().describe("Whether to add watermark.").optional(),
    return_last_frame: z.boolean().describe("Whether to return last frame image URL.").optional(),
    output_format: z.enum(["mp4", "mov"]).describe("Output container format.").optional(),
    seed: z.number().int().describe("Random seed.").optional(),
    omni_reference_task_type: z.enum(["reference", "edit", "extend"]).describe("Omni reference task mode.").optional(),
}).strict();
