import { expect, it } from "vitest";
import { DIMENSIONS, pack, PACKED_LENGTH, similarity, storyMatch, unpack } from "./vectors";

const wave = (shift: number) => Array.from({ length: DIMENSIONS }, (_, index) => Math.sin(index + shift) / 20);

it("packs a vector small without changing what it is close to", () => {
  const [a, b] = [wave(0), wave(0.5)];
  const exact = a.reduce((total, value, index) => total + value * b[index], 0) / (Math.hypot(...a) * Math.hypot(...b));
  expect(pack(a)).toHaveLength(PACKED_LENGTH);
  expect(similarity(unpack(pack(a)), unpack(pack(b)))).toBeCloseTo(exact, 2);
  expect(similarity(unpack(pack(a)), unpack(pack(a)))).toBeCloseTo(1, 5);
  expect(similarity(unpack(pack(a)), unpack(pack(a.map((value) => -value))))).toBeCloseTo(-1, 2);
});

it("prefers a strong match with one favorite and rewards matching several", () => {
  const [a, b, between] = [wave(0), wave(Math.PI / 2), wave(Math.PI / 4)].map((values) => unpack(pack(values)));
  expect(storyMatch(a, [a, b])).toBeCloseTo(0.75, 1);
  expect(storyMatch(between, [a, b])).toBeCloseTo(0.71, 1);
  expect(storyMatch(a, [])).toBe(0);
});
