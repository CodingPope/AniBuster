import { z } from "zod";

/** Membership cards one visitor can have the AI answer in a day. */
export const SEARCHES_PER_DAY = 10;

/** Three for each search, plus 20 for swaps. */
export const STREAMING_CHECKS_PER_DAY = SEARCHES_PER_DAY * 3 + 20;

/** What an endpoint returns once a visitor has used up their day. */
export const DailyLimitSchema = z.object({ dailyLimitResetsAt: z.number() });
export type DailyLimit = z.infer<typeof DailyLimitSchema>;

/** The day ends at midnight UTC, so this gives the time where the visitor is. */
export function dailyLimitMessage(resetsAt: number): string {
  const time = new Date(resetsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `You've used your ${SEARCHES_PER_DAY} AI searches for the day, so we matched these by theme. You get more at ${time}. `;
}
