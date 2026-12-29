import { describe, expect, it } from "vitest";
import { addEntry, EMPTY_CARD, parseCard } from "./card";

describe("addEntry", () => {
  it("trims, and ignores blanks, repeats and anything past the limit", () => {
    expect(addEntry([], "  Dark ", 5)).toEqual(["Dark"]);
    expect(addEntry(["Dark"], "dark", 5)).toEqual(["Dark"]);
    expect(addEntry(["Dark"], "   ", 5)).toEqual(["Dark"]);
    expect(addEntry(["A", "B"], "C", 2)).toEqual(["A", "B"]);
  });
});

describe("parseCard", () => {
  it("round trips a saved card", () => {
    const card = { ...EMPTY_CARD, favorites: ["Dark"], moods: ["Crime" as const], time: "haul" as const };
    expect(parseCard(JSON.stringify(card))).toEqual(card);
  });

  it("reads the old one night choice as a movie", () => {
    expect(parseCard(JSON.stringify({ time: "night" })).time).toBe("movie");
  });

  it("falls back to defaults for missing or damaged data", () => {
    expect(parseCard(null)).toEqual(EMPTY_CARD);
    expect(parseCard("{oops")).toEqual(EMPTY_CARD);
    expect(parseCard(JSON.stringify({ favorites: [1, "Dark"], moods: ["Nope"], time: "forever" }))).toEqual({
      ...EMPTY_CARD,
      favorites: ["Dark"],
    });
  });
});
