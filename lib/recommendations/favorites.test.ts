import { expect, it } from "vitest";
import { EMPTY_CARD } from "@/lib/card/card";
import { applyUnderstood, recognizedOnly } from "./favorites";

it("fixes typos, merges repeats and reports what it couldn't recognize", () => {
  const card = { ...EMPTY_CARD, favorites: ["braking bad", "Breaking Bad", "asdfgh", "Dark"] };
  const result = applyUnderstood(card, [
    { typed: "braking bad", title: "Breaking Bad", themes: ["Crime"] },
    { typed: "asdfgh", title: null, themes: [] },
  ]);
  expect(result.card.favorites).toEqual(["Breaking Bad", "asdfgh", "Dark"]);
  expect(result.unrecognized).toEqual(["asdfgh"]);
});

it("keeps the typed name when the official one is too long, or when it says which version", () => {
  const understood = [
    { typed: "Borat", title: "Borat: Cultural Learnings of America for Make Benefit Glorious Nation of Kazakhstan", themes: [] },
    { typed: "Monster (2003 movie)", title: "Monster", themes: [] },
  ];
  const favorites = understood.map(({ typed }) => typed);
  expect(applyUnderstood({ ...EMPTY_CARD, favorites }, understood).card.favorites).toEqual(favorites);
});

it("leaves out favorites nobody recognized", () => {
  expect(recognizedOnly({ ...EMPTY_CARD, favorites: ["asdfgh", "Dark"] }, ["asdfgh"]).favorites).toEqual(["Dark"]);
});
