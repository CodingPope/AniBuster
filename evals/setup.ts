import { vi } from "vitest";
import type { RequestEvent } from "@/lib/server/telemetry";

/**
 * Runs the app's own endpoints with everything real except Redis, so evals don't use up anyone's
 * daily searches, read saved answers or show up in the AI report.
 */
const recorded = vi.hoisted(() => {
  const events: unknown[] = [];
  Object.assign(globalThis, { evalEvents: events });
  return events;
});
const searches = vi.hoisted(() => new Map<string, unknown>());

vi.mock("next/server", async (load) => ({ ...(await load<typeof import("next/server")>()), after: (task: () => unknown) => void task() }));
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = () => undefined;
    static fixedWindow = () => undefined;
    limit = async () => ({ success: true, reset: 0 });
  },
}));
vi.mock("@upstash/redis", () => ({
  Redis: class {
    // Saved answers stay out of it, but the picks need the search they belong to.
    get = async (key: string) => (key.includes(":search:") ? searches.get(key) : null) ?? null;
    set = async (key: string, value: unknown) => void searches.set(key, value);
    pipeline = () => {
      const pipeline = {
        lpush: (_key: string, event: RequestEvent) => (recorded.push(event), pipeline),
        ltrim: () => pipeline, expire: () => pipeline, exec: async () => [],
      };
      return pipeline;
    };
  },
}));

vi.spyOn(console, "info").mockImplementation(() => {}); // the request log
