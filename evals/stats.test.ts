import { expect, it } from "vitest";
import { likelyRange, settle, verdictOn } from "./stats";

it("only calls a winner when the judge agrees with itself in both orders", () => {
  expect(settle(1, 1)).toBe(1);
  expect(settle(1, 0)).toBe(0.5);
  expect(settle(1, 0.5)).toBe(1);
  expect(settle(0, 0.5)).toBe(0);
});

it("needs more than a small lead before it says one side is better", () => {
  const cards = (wins: number, losses: number) => [...Array(wins).fill(1), ...Array(losses).fill(0)];
  expect(verdictOn(likelyRange(cards(16, 14)))).toBe("unclear");
  expect(verdictOn(likelyRange(cards(26, 4)))).toBe("in favor");
  expect(verdictOn(likelyRange(cards(4, 26)))).toBe("against");
});
