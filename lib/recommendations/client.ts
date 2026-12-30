import type { MembershipCard } from "@/lib/card/card";
import { getTitle, registerFavorites, registerTitles } from "@/lib/catalog";
import { connectedFavorites } from "@/lib/matching/matching";
import { postJson, type Reply } from "@/lib/postJson";
import { namedChoices, type Taste } from "@/lib/taste/taste";
import { registerVectors } from "@/lib/taste/vectors";
import { meaningOf } from "./favorites";
import { CandidatesSchema, PicksSchema, type Candidates, type CandidatesRequest, type Picks, type PicksRequest } from "./schema";

/** Titles the AI suggests for a card, and how it read the favorites. Pass the ids that were on the wall to get different ones. */
export async function fetchCandidates(card: MembershipCard, taste: Taste, stockedIds: readonly string[] = []): Promise<Reply<Candidates>> {
  const stocked = stockedIds.map(getTitle).map(({ anilistId, title }) => ({ anilistId, title }));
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

export function fetchPicks(card: MembershipCard, taste: Taste, wallIds: readonly string[]): Promise<Reply<Picks>> {
  const { favorites, experience, moods } = card;
  const candidates = wallIds.map(getTitle).map((candidate) => {
    const { id, title, themes, fame, blurb } = candidate;
    return { id, title, themes: [...themes], fame, summary: blurb, connectsTo: connectedFavorites(candidate, card) };
  });
  const { liked, disliked } = namedChoices(taste);
  const request: PicksRequest = { favorites: [...favorites], experience, moods: [...moods], liked, disliked, candidates };
  return postJson("/api/recommendations", request, PicksSchema);
}
