import { z } from "zod";
import { zPrompt, zRatio5, zUrlList } from "../../../schema/video.ts";

export const zSeedance25DenebolaBody = z.object({
    prompt: zPrompt,
    seconds: z.number().int().min(4).max(30).describe("Duration in seconds (4-30).").optional(),
    resolution: z.enum(["480p", "720p"]).describe("Output resolution.").optional(),
    ratio: zRatio5.describe("Output aspect ratio.").optional(),
    image_urls: zUrlList(9, "Reference image URLs (max 9).").optional(),
    video_urls: zUrlList(3, "Reference video URLs (max 3).").optional(),
    audio_urls: zUrlList(3, "Reference audio URLs (max 3; requires image or video).").optional(),
}).strict();
