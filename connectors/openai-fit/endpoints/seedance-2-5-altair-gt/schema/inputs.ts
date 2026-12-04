import { z } from "zod";
import { zPrompt, zRatio6, zUrlList } from "../../../schema/video.ts";

export const zSeedance25AltairGtBody = z.object({
    prompt: zPrompt,
    seconds: z.number().int().min(5).max(30).describe("Duration in seconds (5-30).").optional(),
    resolution: z.enum(["720p"]).describe("Output resolution.").optional(),
    ratio: zRatio6.describe("Output aspect ratio.").optional(),
    image_urls: zUrlList(30, "Reference image URLs (max 30).").optional(),
}).strict();
