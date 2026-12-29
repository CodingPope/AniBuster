import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getTitle } from "@/lib/catalog";

let fetchListings: typeof import("./listings").fetchListings;
const fetchMock = vi.fn<() => Promise<Response>>();

const media = (titleId: string) => ({
  id: getTitle(titleId).anilistId,
  coverImage: { extraLarge: `https://example.com/${titleId}.jpg` },
  externalLinks: [{ site: "Netflix", url: "https://netflix.example/1", type: "STREAMING", isDisabled: false }],
});
const answer = () => Response.json({ data: { page1: { media: [media("akira")] }, page2: { media: [media("flcl")] } } });
const streaming = [{ site: "Netflix", url: "https://netflix.example/1" }];
const LISTINGS = {
  akira: { coverUrl: "https://example.com/akira.jpg", streaming, hasOtherStreaming: false },
  flcl: { coverUrl: "https://example.com/flcl.jpg", streaming, hasOtherStreaming: false },
};

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.resetModules(); // forget listings remembered by the previous test
  ({ fetchListings } = await import("./listings"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

it("combines every page into listings and shares one request", async () => {
  fetchMock.mockImplementation(async () => answer());
  expect(await Promise.all([fetchListings(), fetchListings()])).toEqual([LISTINGS, LISTINGS]);
  expect(await fetchListings()).toEqual(LISTINGS);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("waits as long as AniList asks before trying again", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ data: null }, { status: 429, headers: { "Retry-After": "30" } }));
  fetchMock.mockResolvedValueOnce(answer());
  expect(await fetchListings()).toEqual({});
  vi.advanceTimersByTime(29_000);
  expect(await fetchListings()).toEqual({});
  expect(fetchMock).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1_000);
  expect(await fetchListings()).toEqual(LISTINGS);
});

it("keeps the last listings when a later answer is unusable", async () => {
  fetchMock.mockResolvedValueOnce(answer());
  fetchMock.mockResolvedValueOnce(Response.json({ data: null }));
  await fetchListings();
  vi.advanceTimersByTime(25 * 60 * 60 * 1000);
  expect(await fetchListings()).toEqual(LISTINGS);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("skips an entry without a cover and keeps the rest", async () => {
  const media1 = [{ ...media("akira"), coverImage: { extraLarge: null } }, media("flcl")];
  fetchMock.mockResolvedValueOnce(Response.json({ data: { page1: { media: media1 } } }));
  expect(await fetchListings()).toEqual({ flcl: LISTINGS.flcl });
});
