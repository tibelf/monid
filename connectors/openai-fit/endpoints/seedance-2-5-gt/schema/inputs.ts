import { z } from "zod";
import { zPrompt, zRatioAdaptive, zUrlList } from "../../../schema/video.ts";

export const zSeedance25GtBody = z.object({
    prompt: zPrompt,
    seconds: z.number().int().min(4).max(30).describe("Duration in seconds (4-30).").optional(),
    resolution: z.enum(["480p", "720p", "1080p"]).describe("Output resolution.").optional(),
    ratio: zRatioAdaptive.describe("Output aspect ratio.").optional(),
    image_urls: zUrlList(30, "Reference image URLs (max 30).").optional(),
    video_urls: zUrlList(10, "Reference video URLs (max 10).").optional(),
    audio_urls: zUrlList(10, "Reference audio URLs (max 10).").optional(),
    generate_audio: z.boolean().describe("Whether to generate synchronized audio.").optional(),
    watermark: z.boolean().describe("Whether to add watermark.").optional(),
    return_last_frame: z.boolean().describe("Whether to return last frame image URL.").optional(),
    output_format: z.enum(["mp4", "mov"]).describe("Output container format.").optional(),
}).strict();
