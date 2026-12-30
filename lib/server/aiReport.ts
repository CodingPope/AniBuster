import type { ModelCall, RequestEvent } from "./telemetry";

/** Turns recorded requests into the numbers worth watching. scripts/ai-report.mjs uses this too, so it can only import types. */

/** The value that this share of the others are at or below. A p95 of 9 seconds means 1 in 20 took longer than that. */
export function percentile(values: readonly number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? 0;
}

function groupBy<Item>(items: readonly Item[], keyOf: (item: Item) => string): Array<[string, Item[]]> {
  const groups = new Map<string, Item[]>();
  for (const item of items) groups.set(keyOf(item), [...(groups.get(keyOf(item)) ?? []), item]);
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

const shareOf = <Item>(items: readonly Item[], matches: (item: Item) => boolean) =>
  items.length ? items.filter(matches).length / items.length : 0;
const total = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0);
const costOfCalls = (calls: readonly ModelCall[]) => total(calls.map(({ costUsd }) => costUsd ?? 0));

export function summarize(events: readonly RequestEvent[]) {
  const calls = events.flatMap((event) => event.calls);
  const searches = events.filter(({ endpoint, outcome }) => endpoint === "candidates" && outcome === "answered").length;
  const costUsd = costOfCalls(calls);
  return {
    costUsd,
    /** Everything spent, including streaming checks and failures, for each wall that was stocked by the AI. */
    costPerSearchUsd: searches ? costUsd / searches : null,
    callsWithoutPrice: calls.filter((call) => call.costUsd === null).length,
    endpoints: groupBy(events, ({ endpoint }) => endpoint).map(([endpoint, group]) => {
      // Saved answers return almost at once and would hide how slow the AI is.
      const times = group.filter(({ outcome }) => outcome === "answered").map(({ ms }) => ms);
      return {
        endpoint,
        requests: group.length,
        cached: shareOf(group, ({ outcome }) => outcome === "cached"),
        limited: shareOf(group, ({ outcome }) => outcome === "limited"),
        rejected: shareOf(group, ({ outcome }) => outcome === "rejected"),
        failed: shareOf(group, ({ outcome }) => outcome === "failed"),
        /** Answered, but with a part missing. */
        partial: shareOf(group, ({ outcome, fallbacks }) => outcome === "answered" && fallbacks.length > 0),
        p50Ms: percentile(times, 0.5),
        p95Ms: percentile(times, 0.95),
        costUsd: costOfCalls(group.flatMap((event) => event.calls)),
      };
    }),
    calls: groupBy(calls, ({ name }) => name).map(([name, group]) => ({
      name,
      calls: group.length,
      errors: shareOf(group, ({ error }) => Boolean(error)),
      p95Ms: percentile(group.map(({ ms }) => ms), 0.95),
      inputTokens: Math.round(total(group.map(({ inputTokens }) => inputTokens)) / group.length),
      outputTokens: Math.round(total(group.map(({ outputTokens }) => outputTokens)) / group.length),
      costUsd: costOfCalls(group),
    })),
    problems: groupBy(
      events.flatMap((event) => [
        ...event.fallbacks,
        ...event.calls.flatMap(({ name, error }) => (error ? [`${name}: ${error}`] : [])),
      ]),
      (problem) => problem,
    ).map(([problem, group]) => ({ problem, count: group.length })),
  };
}
