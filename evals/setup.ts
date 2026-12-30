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
    get = async () => null;
    set = async () => null;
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
