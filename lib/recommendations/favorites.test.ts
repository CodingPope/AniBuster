import { expect, it } from "vitest";
import { EMPTY_CARD } from "@/lib/card/card";
import { applyUnderstood } from "./favorites";

it("fixes typos, merges repeats and reports what it couldn't recognize", () => {
  const card = { ...EMPTY_CARD, favorites: ["braking bad", "Breaking Bad", "asdfgh", "Dark"] };
  const result = applyUnderstood(card, [
    { typed: "braking bad", title: "Breaking Bad", themes: ["Crime"] },
    { typed: "asdfgh", title: null, themes: [] },
  ]);
  expect(result.card.favorites).toEqual(["Breaking Bad", "asdfgh", "Dark"]);
  expect(result.unrecognized).toEqual(["asdfgh"]);
});
