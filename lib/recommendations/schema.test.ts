import { describe, expect, it } from "vitest";
import {
  RecommendationRequestSchema,
  parseRecommendationOutput,
} from "./schema";

const candidateIds = new Set(["a", "b", "c", "d"]);
const picks = [
  { candidateId: "a", reason: "It shares the mystery you enjoy." },
  { candidateId: "b", reason: "Its character drama fits your favorites." },
  { candidateId: "c", reason: "It matches your requested mood." },
];

describe("recommendation validation", () => {
  it("accepts exactly three distinct candidates from the supplied set", () => {
    expect(
      parseRecommendationOutput(JSON.stringify({ picks }), candidateIds),
    ).toEqual({ picks });
  });

  it("rejects duplicate and unknown candidate ids", () => {
    const duplicatePicks = [...picks.slice(0, 2), { ...picks[0] }];
    expect(() =>
      parseRecommendationOutput(
        JSON.stringify({ picks: duplicatePicks }),
        candidateIds,
      ),
    ).toThrow();

    const unknownPicks = [
      ...picks.slice(0, 2),
      { ...picks[2], candidateId: "x" },
    ];
    expect(() =>
      parseRecommendationOutput(
        JSON.stringify({ picks: unknownPicks }),
        candidateIds,
      ),
    ).toThrow("outside the candidate list");
  });

  it("rejects a response that does not contain exactly three picks", () => {
    expect(() =>
      parseRecommendationOutput(
        JSON.stringify({ picks: picks.slice(0, 2) }),
        candidateIds,
      ),
    ).toThrow();
  });

  it("rejects requests with duplicate candidate ids", () => {
    const result = RecommendationRequestSchema.safeParse({
      favorites: ["One", "Two", "Three"],
      moods: [],
      candidates: [
        { id: "a", title: "A", tags: [] },
        { id: "a", title: "Also A", tags: [] },
        { id: "c", title: "C", tags: [] },
      ],
    });
    expect(result.success).toBe(false);
  });
});
