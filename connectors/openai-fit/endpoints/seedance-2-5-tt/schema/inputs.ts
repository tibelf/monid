import { z } from "zod";
import { zPrompt, zRatio6, zUrlList } from "../../../schema/video.ts";

export const zSeedance25TtBody = z.object({
    prompt: zPrompt,
    seconds: z
        .union([
            z.literal(4),
            z.literal(5),
            z.literal(6),
            z.literal(8),
            z.literal(9),
            z.literal(10),
            z.literal(12),
            z.literal(15),
            z.literal(20),
        ])
        .describe("Allowed durations in seconds: 4, 5, 6, 8, 9, 10, 12, 15, 20 (720p max 9s, 480p max 20s).")
        .optional(),
    resolution: z.enum(["480p", "720p"]).describe("Output resolution.").optional(),
    ratio: zRatio6.describe("Output aspect ratio.").optional(),
    image_urls: zUrlList(30, "Reference image URLs (max 30).").optional(),
    video_urls: zUrlList(10, "Reference video URLs (max 10).").optional(),
    audio_urls: zUrlList(10, "Reference audio URLs (max 10).").optional(),
}).strict();
