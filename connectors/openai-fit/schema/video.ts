import { z } from "zod";

export const zRatio5 = z.enum(["16:9", "9:16", "4:3", "3:4", "1:1"]);

export const zRatio6 = z.enum(["16:9", "9:16", "4:3", "3:4", "1:1", "21:9"]);

export const zRatioAuto = z.enum([
    "auto",
    "16:9",
    "9:16",
    "4:3",
    "3:4",
    "1:1",
    "21:9",
]);

export const zRatioAdaptive = z.enum([
    "adaptive",
    "16:9",
    "9:16",
    "4:3",
    "3:4",
    "1:1",
    "21:9",
]);

export const zMediaUrl = z
    .string()
    .min(1)
    .describe("Publicly reachable http(s) URL (or data URL where supported).");

export function zUrlList(max: number, description: string) {
    return z.array(zMediaUrl).max(max).describe(description);
}

export const zPrompt = z
    .string()
    .min(1)
    .describe("Text prompt describing the video to generate.");
