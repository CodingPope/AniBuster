import { describe, expect, it } from "vitest";
import { EMPTY_CARD } from "@/lib/card/card";
import { TITLES } from "@/lib/catalog";
import { AnimeTitleSchema, picksSchemaFor, PicksRequestSchema, CardSchema, type PicksRequest } from "./schema";

const favorites = ["Breaking Bad", "Severance", "Dark"];
const request: PicksRequest = {
  favorites,
  experience: "few",
  moods: [],
  candidates: ["a", "b", "c", "d"].map((id) => ({ id, title: id, themes: ["Dark"], fame: 1, summary: "" })),
};
const pick = (candidateId: string, favorite = "Dark") => ({ candidateId, favorite, reason: "Same slow dread." });
const isValid = (picks: unknown) => picksSchemaFor(request).safeParse(picks).success;

describe("picks", () => {
  it("must be three different candidates tied to real favorites", () => {
    expect(isValid({ safeBet: pick("a"), wildCard: pick("b"), hiddenGem: pick("c") })).toBe(true);
    expect(isValid({ safeBet: pick("a"), wildCard: pick("a"), hiddenGem: pick("c") })).toBe(false);
    expect(isValid({ safeBet: pick("a"), wildCard: pick("b"), hiddenGem: pick("made-up") })).toBe(false);
    expect(isValid({ safeBet: pick("a"), wildCard: pick("b"), hiddenGem: pick("c", "Lost") })).toBe(false);
    expect(isValid({ safeBet: pick("a"), wildCard: pick("b") })).toBe(false);
  });

  it("must include a hidden gem that isn't famous, when the wall has enough of them", () => {
    const candidates = request.candidates.map((candidate): PicksRequest["candidates"][number] =>
      ({ ...candidate, fame: candidate.id === "a" ? 1 : 3 }));
    const schema = picksSchemaFor({ ...request, candidates });
    expect(schema.safeParse({ safeBet: pick("b"), wildCard: pick("c"), hiddenGem: pick("a") }).success).toBe(false);
    expect(schema.safeParse({ safeBet: pick("a"), wildCard: pick("c"), hiddenGem: pick("b") }).success).toBe(true);
  });

  it("can't be requested from repeated candidates", () => {
    const [first] = request.candidates;
    expect(PicksRequestSchema.safeParse(request).success).toBe(true);
    expect(PicksRequestSchema.safeParse({ ...request, candidates: [first, first, first] }).success).toBe(false);
  });
});

it("accepts a full card and needs enough favorites", () => {
  expect(CardSchema.safeParse({ ...EMPTY_CARD, favorites }).success).toBe(true);
  expect(CardSchema.safeParse({ ...EMPTY_CARD, favorites: ["One"] }).success).toBe(false);
});

describe("titles from the server", () => {
  const listed = (url: string) => ({
    ...TITLES[0], listing: { coverUrl: "https://example.com/a.jpg", streaming: [{ site: "Netflix", url }], hasOtherStreaming: false },
  });

  it("arrive with every field intact", () => {
    for (const title of [...TITLES, listed("https://netflix.example/")]) expect(AnimeTitleSchema.parse(title)).toEqual(title);
  });

  it("are rejected when incomplete or linking somewhere unsafe", () => {
    expect(AnimeTitleSchema.safeParse({ id: "a", themes: ["Dark"] }).success).toBe(false);
    expect(AnimeTitleSchema.safeParse(listed("javascript:alert(1)")).success).toBe(false);
  });
});
