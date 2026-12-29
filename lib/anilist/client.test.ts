import { afterEach, beforeEach, expect, it, vi } from "vitest";

let client: typeof import("./client");
const fetchMock = vi.fn(async () => Response.json({ data: {} }));

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  vi.resetModules();
  client = await import("./client");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fetchMock.mockClear();
});

it("counts every search until a minute has passed", async () => {
  await client.queryAniList("{}", {}, { cost: 12 });
  expect(client.requestsLeft()).toBe(16);
  vi.advanceTimersByTime(60_000);
  expect(client.requestsLeft()).toBe(28);
});

it("sends nothing after a 429 until AniList allows it", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({}, { status: 429, headers: { "Retry-After": "30" } }));
  await expect(client.queryAniList("{}", {})).rejects.toThrow("429");
  await expect(client.queryAniList("{}", {})).rejects.toThrow("rate limit");
  expect(client.requestsLeft()).toBe(0);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(30_000);
  await expect(client.queryAniList("{}", {})).resolves.toEqual({ data: {} });
});
