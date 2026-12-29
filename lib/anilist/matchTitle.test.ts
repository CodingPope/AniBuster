import { expect, it } from "vitest";
import { matchSuggestion, type SearchResult } from "./matchTitle";

const result = (id: number, english: string, year: number, format = "TV"): SearchResult => ({
  id, format, title: { english, romaji: null }, synonyms: [], startDate: { year },
});

it("prefers the exact title from the right year", () => {
  const results = [result(1, "Fruits Basket", 2001), result(2, "Fruits Basket", 2019)];
  expect(matchSuggestion({ title: "Fruits Basket", year: 2019 }, results)).toBe(2);
});

it("accepts a longer official title from the same year", () => {
  expect(matchSuggestion({ title: "Kaiji", year: 2007 }, [result(3, "Kaiji: Ultimate Survivor", 2007)])).toBe(3);
});

it("rejects invented titles and music videos", () => {
  expect(matchSuggestion({ title: "Neon Lawyer", year: 2010 }, [result(4, "Neon Genesis", 2010)])).toBeUndefined();
  expect(matchSuggestion({ title: "Shelter", year: 2016 }, [result(5, "Shelter", 2016, "MUSIC")])).toBeUndefined();
});
