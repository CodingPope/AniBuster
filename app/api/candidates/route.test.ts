import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EMPTY_CARD } from "@/lib/card/card";
import { POST } from "./route";

const saved = vi.hoisted(() => new Map<string, unknown>());
const counts = vi.hoisted(() => new Map<string, number>());
vi.mock("@upstash/ratelimit", () => ({
  Ratelimit: class {
    static slidingWindow = () => Infinity;
    static fixedWindow = (max: number) => max;
    constructor(private config: { limiter: number; prefix: string }) {}
    limit = async (visitor: string) => {
      const key = `${this.config.prefix}:${visitor}`;
      const uses = (counts.get(key) ?? 0) + 1;
      counts.set(key, uses);
      return { success: uses <= this.config.limiter, reset: 1_800_000_000_000 };
    };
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
  ...found(id, english, []), isAdult: false, status: "FINISHED", source: "MANGA", episodes: 24, duration: 24, popularity: 5000,
  genres: ["Mystery"], coverImage: { extraLarge: "https://example.com/a.jpg" }, description: "A plot.", tags: [],
  externalLinks: [], nextAiringEpisode: null, relations: { edges: [] }, characters: { edges: [] },
});

let suggestions: Array<{ episodes: number; title: string; year: number }>;
let understand: () => Response;

beforeEach(() => {
  saved.clear();
  counts.clear();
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

function post(favorites: string[], ip = "203.0.113.1") {
  const request = new NextRequest("http://localhost/api/candidates", {
    method: "POST", headers: { "x-forwarded-for": ip }, body: JSON.stringify({ ...EMPTY_CARD, favorites }),
  });
  return POST(request);
}
const ask = async (favorites: string[]) => (await post(favorites)).json();

it("tries again after the typo check fails, instead of reusing the answer", async () => {
  suggestions = [{ episodes: 37, title: "Death Note", year: 2006 }];
  understand = () => new Response("busy", { status: 500 });
  const favorites = ["braking bad", "Dark", "Severance"];
  expect((await ask(favorites)).understood).toEqual([]);
  understand = () => aiAnswer({ favorites: [{ typed: "braking bad", title: "Breaking Bad", themes: ["Crime"] }] });
  expect((await ask(favorites)).understood).toHaveLength(1);
});

it("keeps the good AniList entries when one is malformed", async () => {
  suggestions = [{ episodes: 24, title: "Good One", year: 2010 }, { episodes: 24, title: "Odd One", year: 2010 }];
  expect((await ask(["Breaking Bad", "Dark", "Severance"])).ids).toEqual(["anilist-900001"]);
});

it("gives each visitor 10 searches a day, and doesn't count saved answers", async () => {
  suggestions = [{ episodes: 37, title: "Death Note", year: 2006 }];
  understand = () => aiAnswer({ favorites: [] });
  const card = (search: number) => ["Breaking Bad", "Dark", `Show ${search}`];
  for (let search = 1; search <= 10; search++) {
    expect((await post(card(search))).status).toBe(200);
    expect((await post(card(search))).status).toBe(200);
  }
  const refused = await post(card(11));
  expect(refused.status).toBe(429);
  expect(await refused.json()).toEqual({ dailyLimitResetsAt: 1_800_000_000_000 });
  expect((await post(card(1))).status).toBe(200);
  expect((await post(card(11), "203.0.113.2")).status).toBe(200);
});
