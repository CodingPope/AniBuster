import { z } from "zod";

/** Services in the order people are most likely to have them. */
export const SERVICES = [
  "Crunchyroll", "Netflix", "Hulu", "Prime Video", "Disney+", "HBO Max", "HIDIVE", "Tubi", "Pluto TV",
  "The Roku Channel", "Peacock", "Paramount+", "Apple TV+", "Adult Swim", "RetroCrush", "Criterion Channel",
  "Hoopla", "Kanopy", "Plex", "YouTube",
] as const;
export type Service = (typeof SERVICES)[number];

export const StreamingRequestSchema = z.object({
  title: z.string().trim().min(1).max(200),
  year: z.int().min(1900).max(2100),
});

/** What the AI found for the United States. */
export const StreamingReportSchema = z.object({
  services: z.array(z.enum(SERVICES)),
  /** True when it also streams on a service we don't have a name for. */
  hasOthers: z.boolean(),
  sourceUrl: z.url({ protocol: /^https$/ }),
});
export type StreamingReport = z.infer<typeof StreamingReportSchema>;
