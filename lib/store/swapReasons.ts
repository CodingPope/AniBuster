import type { AnimeTitle } from "@/lib/catalog";
import { hoursToWatch } from "@/lib/catalog/describe";
import type { Verdict } from "@/lib/taste/taste";

export type SwapReason = "long" | "dark" | "seen" | "nope";

export const SWAP_REASONS: ReadonlyArray<{ reason: SwapReason; label: string }> = [
  { reason: "long", label: "Too long" },
  { reason: "dark", label: "Too dark" },
  { reason: "seen", label: "Seen it" },
  { reason: "nope", label: "Not for me" },
];

/** What a swap says about someone's taste. Being too long or already seen says nothing about whether they'd like it. */
export function verdictFor(reason?: SwapReason): Verdict | undefined {
  switch (reason) {
    case undefined: return "swapped";
    case "nope": return "nope";
    case "dark": return "dark";
    case "long":
    case "seen": return undefined;
    default: {
      const _exhaustive: never = reason;
      return _exhaustive;
    }
  }
}

export interface SwapPlan {
  message: string;
  /** Set when similar titles leave the wall along with the rejected pick. */
  clearing?: {
    matches: (title: AnimeTitle) => boolean;
    /** Shown when clearing would leave nothing to offer. */
    fallbackMessage: string;
  };
}

export function planSwap(rejected: AnimeTitle | undefined, reason?: SwapReason): SwapPlan {
  if (rejected && reason === "long") {
    const limit = hoursToWatch(rejected) * 0.7;
    return {
      message: "Pulled the longer titles. Here's something shorter.",
      clearing: {
        matches: (title) => hoursToWatch(title) > limit,
        fallbackMessage: "That was already about the shortest that fits. Here's another one.",
      },
    };
  }
  if (rejected && reason === "dark") {
    return {
      message: "Pulled the darker titles. Here's something lighter.",
      clearing: {
        matches: ({ themes }) => themes.includes("Dark") || themes.includes("Horror"),
        fallbackMessage: "Nothing lighter fits your card. Here's another one.",
      },
    };
  }
  if (rejected && reason === "seen") {
    return { message: "Noted, you've seen it. Here's another one." };
  }
  if (rejected && reason === "nope") {
    return { message: "Got it, we won't suggest that again. Here's another one." };
  }
  return { message: "Here's another one." };
}
