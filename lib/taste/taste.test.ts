import { describe, expect, it } from "vitest";
import { TITLES, getTitle } from "@/lib/catalog";
import { forget, isSettled, MAX_TASTE_ENTRIES, namedChoices, parseTaste, remember, themeLeanings, type Taste } from "./taste";

const monster = getTitle("monster");

describe("remember", () => {
  it("keeps the latest verdict for a title, and can forget it", () => {
    const taste = remember(remember([], monster, "pulled"), monster, "nope");
    expect(taste.map(({ verdict }) => verdict)).toEqual(["nope"]);
    expect(isSettled(monster, taste)).toBe(true);
    expect(forget(taste, monster.anilistId)).toEqual([]);
  });

  it("doesn't let swaps without a reason push out a clear no", () => {
    const swaps = Array.from({ length: MAX_TASTE_ENTRIES * 2 }, (_, index) => ({ ...monster, anilistId: 1_000_000 + index }));
    const taste = swaps.reduce<Taste>((all, title) => remember(all, title, "swapped"), remember([], monster, "nope"));
    expect(isSettled(monster, taste)).toBe(true);
    expect(taste.length).toBeLessThan(MAX_TASTE_ENTRIES);
  });
});

describe("themeLeanings", () => {
  it("only blames the dark themes when a title was too dark", () => {
    expect([...themeLeanings(remember([], monster, "dark")).keys()]).toEqual(["Dark"]);
  });

  it("stays small enough for the card's favorites to lead", () => {
    const taste = TITLES.reduce<Taste>((all, title) => remember(all, title, "nope"), []);
    expect(Math.min(...themeLeanings(taste).values())).toBeGreaterThanOrEqual(-2.5);
  });
});

it("names choices for the AI without the swaps that had no reason", () => {
  const taste = remember(remember(remember([], monster, "nope"), getTitle("haikyu"), "swapped"), getTitle("death-note"), "watching");
  expect(namedChoices(taste)).toEqual({ liked: ["Death Note"], disliked: ["Monster"], tooDark: [] });
});

it("reads saved taste and drops only the damaged parts", () => {
  const taste = remember([], monster, "nope");
  expect(parseTaste(JSON.stringify(taste))).toEqual(taste);
  expect(parseTaste(JSON.stringify([{ title: 4 }, ...taste, { ...taste[0], vector: "short" }]))).toEqual(taste);
  expect(parseTaste("{oops")).toEqual([]);
  expect(parseTaste(null)).toEqual([]);
});
