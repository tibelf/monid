import { z } from "zod";
import { zPrompt, zRatio5, zUrlList } from "../../../schema/video.ts";

export const zSeedance25CokeBody = z.object({
    prompt: zPrompt,
    seconds: z.number().int().min(5).max(30).describe("Duration in seconds (5-30).").optional(),
    resolution: z.enum(["720p"]).describe("Output resolution.").optional(),
    ratio: zRatio5.describe("Output aspect ratio.").optional(),
    image_urls: zUrlList(30, "Reference image URLs (max 30).").optional(),
    video_urls: zUrlList(10, "Reference video URLs (max 10).").optional(),
    audio_urls: zUrlList(10, "Reference audio URLs (max 10).").optional(),
}).strict();
