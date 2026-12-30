import { expect, it } from "vitest";
import { percentile, summarize } from "./aiReport";
import { costOf } from "./prices";
import type { ModelCall, RequestEvent } from "./telemetry";

const call: ModelCall = {
  name: "anime_picks", model: "gpt-6-luna", ms: 900, costUsd: 0.01, inputTokens: 100, cachedTokens: 0, outputTokens: 50, webSearches: 0,
};
const event = (more: Partial<RequestEvent>): RequestEvent =>
  ({ id: "1", at: "2026-12-30T00:00:00.000Z", endpoint: "candidates", outcome: "answered", ms: 1000, calls: [], fallbacks: [], ...more });

it("finds percentiles", () => {
  const values = Array.from({ length: 100 }, (_, index) => 100 - index);
  expect(percentile(values, 0.95)).toBe(95);
  expect(percentile([7], 0.95)).toBe(7);
  expect(percentile([], 0.95)).toBe(0);
});

it("charges for cached tokens, web searches and unknown models correctly", () => {
  const usage = { inputTokens: 1_000_000, cachedTokens: 500_000, outputTokens: 1_000_000, webSearches: 2 };
  expect(costOf("gpt-6-luna", usage)).toBeCloseTo(0.05 + 0.005 + 0.5 + 0.02);
  expect(costOf("something-new", usage)).toBeNull();
});

it("keeps saved answers out of the times, and spreads every cost over the searches", () => {
  const report = summarize([
    event({ ms: 4000, calls: [call], fallbacks: ["anilist_budget"] }),
    event({ ms: 6000, calls: [call] }),
    event({ ms: 5, outcome: "cached" }),
    event({ outcome: "failed", calls: [{ ...call, error: "timeout", costUsd: null }] }),
    event({ endpoint: "streaming", calls: [{ ...call, name: "streaming_services", costUsd: 0.02 }] }),
  ]);
  expect(report.costPerSearchUsd).toBeCloseTo(0.02);
  expect(report.callsWithoutPrice).toBe(1);
  expect(report.endpoints[0]).toMatchObject({ requests: 4, cached: 0.25, failed: 0.25, partial: 0.25, p50Ms: 4000, p95Ms: 6000 });
  expect(report.problems).toEqual([{ problem: "anilist_budget", count: 1 }, { problem: "anime_picks: timeout", count: 1 }]);
});
