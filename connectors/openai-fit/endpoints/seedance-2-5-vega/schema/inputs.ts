import { z } from "zod";
import { zPrompt, zRatioAuto, zUrlList } from "../../../schema/video.ts";

export const zSeedance25VegaBody = z.object({
    prompt: zPrompt,
    seconds: z.number().int().min(4).max(30).describe("Duration in seconds (4-30).").optional(),
    resolution: z.enum(["720p"]).describe("Output resolution.").optional(),
    ratio: zRatioAuto.describe("Output aspect ratio.").optional(),
    image_urls: zUrlList(30, "Reference image URLs (max 30).").optional(),
}).strict();
