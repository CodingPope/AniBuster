import type { MembershipCard } from "@/lib/card/card";
import { getTitle, registerFavorites, registerTitles } from "@/lib/catalog";
import { postJson, type Reply } from "@/lib/postJson";
import type { Taste } from "@/lib/taste/taste";
import { registerVectors } from "@/lib/taste/vectors";
import { meaningOf } from "./favorites";
import { CandidatesSchema, PicksSchema, type Candidates, type CandidatesRequest, type Picks, type PicksRequest } from "./schema";

/** Titles the AI suggests for a card, and how it read the favorites. Pass the ids that were on the wall to get different ones. */
export async function fetchCandidates(card: MembershipCard, taste: Taste, stockedIds: readonly string[] = []): Promise<Reply<Candidates>> {
  const stocked = stockedIds.map(getTitle).map(({ anilistId }) => anilistId);
  const request = { ...card, taste, stocked } satisfies Record<keyof CandidatesRequest, unknown>;
  const reply = await postJson("/api/candidates", request, CandidatesSchema);
  if (reply.status !== "answered") return reply;
  registerTitles(reply.answer.newTitles);
  registerVectors(reply.answer.vectors);
  registerFavorites(reply.answer.understood.flatMap((favorite) => {
    const title = meaningOf(favorite);
    return title ? [{ title, themes: favorite.themes }] : [];
  }));
  return reply;
}

export function fetchPicks(searchId: string, wallIds: readonly string[]): Promise<Reply<Picks>> {
  const request: PicksRequest = { searchId, wallIds: [...wallIds] };
  return postJson("/api/recommendations", request, PicksSchema);
}
