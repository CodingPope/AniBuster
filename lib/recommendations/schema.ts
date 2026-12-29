import { z } from "zod";

export const CandidateSchema = z
  .object({
    id: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(160),
    tags: z.array(z.string().trim().min(1).max(60)).max(30),
  })
  .strict();

export const RecommendationRequestSchema = z
  .object({
    favorites: z.array(z.string().trim().min(1).max(160)).min(3).max(5),
    moods: z.array(z.string().trim().min(1).max(60)).max(2),
    candidates: z.array(CandidateSchema).min(3).max(100),
  })
  .strict()
  .superRefine(({ candidates }, ctx) => {
    const ids = candidates.map(({ id }) => id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Candidate ids must be unique.",
        path: ["candidates"],
      });
    }
  });

export const RecommendationResponseSchema = z
  .object({
    picks: z
      .array(
        z
          .object({
            candidateId: z.string().min(1).max(100),
            reason: z.string().min(1).max(280),
          })
          .strict(),
      )
      .length(3),
  })
  .strict();

export const ValidatedRecommendationResponseSchema = RecommendationResponseSchema
  .superRefine(({ picks }, ctx) => {
    const ids = picks.map(({ candidateId }) => candidateId);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Recommendation ids must be unique.",
        path: ["picks"],
      });
    }
  });

export type RecommendationRequest = z.infer<
  typeof RecommendationRequestSchema
>;
export type RecommendationResponse = z.infer<
  typeof ValidatedRecommendationResponseSchema
>;

export function parseRecommendationOutput(
  content: string,
  candidateIds: ReadonlySet<string>,
): RecommendationResponse {
  const result = ValidatedRecommendationResponseSchema.parse(
    JSON.parse(content),
  );
  if (result.picks.some(({ candidateId }) => !candidateIds.has(candidateId))) {
    throw new Error("The model selected an id outside the candidate list.");
  }
  if (result.picks.some(({ reason }) => !reason.trim())) {
    throw new Error("The model returned an empty recommendation reason.");
  }
  return result;
}
