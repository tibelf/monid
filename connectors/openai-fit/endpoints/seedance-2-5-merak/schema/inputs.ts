import { z } from "zod";
import { zPrompt, zRatio6, zUrlList } from "../../../schema/video.ts";

export const zSeedance25MerakBody = z.object({
    prompt: zPrompt,
    seconds: z.number().int().min(4).max(30).describe("Duration in seconds (4-30).").optional(),
    resolution: z.enum(["720p"]).describe("Output resolution.").optional(),
    ratio: zRatio6.describe("Output aspect ratio.").optional(),
    image_urls: zUrlList(10, "Reference image URLs (max 10).").optional(),
    audio_urls: zUrlList(5, "Reference audio URLs (max 5).").optional(),
}).strict();
