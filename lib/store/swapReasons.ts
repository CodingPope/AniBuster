import type { AnimeTitle } from "@/lib/catalog";
import { hoursToWatch } from "@/lib/catalog/describe";

export type SwapReason = "long" | "dark" | "seen" | "nope";

export const SWAP_REASONS: ReadonlyArray<{ reason: SwapReason; label: string }> = [
  { reason: "long", label: "Too long" },
  { reason: "dark", label: "Too dark" },
  { reason: "seen", label: "Seen it" },
  { reason: "nope", label: "Not for me" },
];

export interface SwapPlan {
  message: string;
  /** Titles to clear from the wall along with the rejected pick. */
  alsoClear?: (title: AnimeTitle) => boolean;
  /** Shown when clearing would leave nothing to offer. */
  fallbackMessage?: string;
}

export function planSwap(rejected: AnimeTitle | undefined, reason?: SwapReason): SwapPlan {
  if (rejected && reason === "long") {
    const limit = hoursToWatch(rejected) * 0.7;
    return {
      message: "Pulled the longer titles. Here's something shorter.",
      alsoClear: (title) => hoursToWatch(title) > limit,
      fallbackMessage: "That was already about the shortest that fits. Here's another one.",
    };
  }
  if (rejected && reason === "dark") {
    return {
      message: "Pulled the darker titles. Here's something lighter.",
      alsoClear: ({ themes }) => themes.includes("Dark") || themes.includes("Horror"),
      fallbackMessage: "Nothing lighter fits your card. Here's another one.",
    };
  }
  if (rejected && reason === "seen") {
    return { message: "Noted, you've seen it. Here's another one." };
  }
  return { message: "Here's another one." };
}
