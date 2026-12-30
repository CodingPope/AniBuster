import { z } from "zod";

/** Searches one visitor can make in a day. Submitting a card is one, and so is restocking a wall that ran out. */
export const SEARCHES_PER_DAY = 10;

/** Three for each search, plus 20 for swaps. */
export const STREAMING_CHECKS_PER_DAY = SEARCHES_PER_DAY * 3 + 20;

/** What an endpoint returns once a visitor has used up their day. */
export const DailyLimitSchema = z.object({ dailyLimitResetsAt: z.number() });
export type DailyLimit = z.infer<typeof DailyLimitSchema>;

/** The day ends at midnight UTC, so this gives the time where the visitor is. */
export function dailyLimitMessage(resetsAt: number, outcome = ", so we matched these by theme"): string {
  const time = new Date(resetsAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `You've used your ${SEARCHES_PER_DAY} AI searches for the day${outcome}. You get more at ${time}. `;
}
