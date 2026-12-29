import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EMPTY_CARD } from "@/lib/card/card";
import { POST } from "./route";

const saved = vi.hoisted(() => new Map<string, unknown>());
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow() {}
    limit = async () => ({ success: true, reset: 0 });
  },
}));
vi.mock("@upstash/redis", () => ({
  Redis: class {
    get = async (key: string) => saved.get(key) ?? null;
    set = async (key: string, value: unknown) => void saved.set(key, value);
    mget = async (keys: string[]) => keys.map((key) => saved.get(key) ?? null);
    pipeline = () => ({ set: (key: string, value: unknown) => void saved.set(key, value), exec: async () => [] });
  },
}));

const aiAnswer = (content: unknown) => Response.json({ choices: [{ message: { content: JSON.stringify(content) } }] });
const found = (id: number, english: string, synonyms: unknown) => ({
  id, format: "TV", synonyms, title: { english, romaji: null }, startDate: { year: 2010 },
});
const details = (id: number, english: string) => ({
  ...found(id, english, []), isAdult: false, status: "FINISHED", source: "MANGA", episodes: 12, duration: 24, popularity: 5000,
  genres: ["Mystery"], coverImage: { extraLarge: "https://example.com/a.jpg" }, description: "A plot.", tags: [],
  externalLinks: [], nextAiringEpisode: null, relations: { edges: [] }, characters: { edges: [] },
});

let suggestions: Array<{ title: string; year: number }>;
let understand: () => Response;

beforeEach(() => {
  saved.clear();
  for (const name of ["OPENAI_API_KEY", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]) vi.stubEnv(name, "test");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (url: string, init: { body: string }) => {
    const body = JSON.parse(init.body);
    if (url.includes("openai")) {
      return body.response_format.json_schema.name === "anime_suggestions" ? aiAnswer({ suggestions }) : understand();
    }
    if (body.variables.ids) return Response.json({ data: { Page: { media: [details(900001, "Good One"), { id: 900002 }] } } });
    return Response.json({ data: { s0: { media: [found(900001, "Good One", [])] }, s1: { media: [found(900002, "Odd One", "not a list")] } } });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function ask(favorites: string[]) {
  const request = new NextRequest("http://localhost/api/candidates", {
    method: "POST", headers: { "x-forwarded-for": "203.0.113.1" }, body: JSON.stringify({ ...EMPTY_CARD, favorites }),
  });
  return (await POST(request)).json();
}

it("tries again after the typo check fails, instead of reusing the answer", async () => {
  suggestions = [{ title: "Death Note", year: 2006 }];
  understand = () => new Response("busy", { status: 500 });
  const favorites = ["braking bad", "Dark", "Severance"];
  expect((await ask(favorites)).understood).toEqual([]);
  understand = () => aiAnswer({ favorites: [{ typed: "braking bad", title: "Breaking Bad", themes: ["Crime"] }] });
  expect((await ask(favorites)).understood).toHaveLength(1);
});

it("keeps the good AniList entries when one is malformed", async () => {
  suggestions = [{ title: "Good One", year: 2010 }, { title: "Odd One", year: 2010 }];
  expect((await ask(["Breaking Bad", "Dark", "Severance"])).ids).toEqual(["anilist-900001"]);
});
