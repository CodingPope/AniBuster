import type { MembershipCard } from "@/lib/card/card";
import { getTitle, registerFavorites, registerTitles } from "@/lib/catalog";
import { postJson } from "@/lib/postJson";
import { meaningOf } from "./favorites";
import { CandidatesSchema, PicksSchema, type Candidates, type Picks, type PicksRequest } from "./schema";

/** Titles the AI suggests for a card, and how it read the favorites. */
export async function fetchCandidates(card: MembershipCard): Promise<Candidates | undefined> {
  const candidates = await postJson("/api/candidates", card, CandidatesSchema);
  if (!candidates) return;
  registerTitles(candidates.newTitles);
  registerFavorites(candidates.understood.flatMap((favorite) => {
    const title = meaningOf(favorite);
    return title ? [{ title, themes: favorite.themes }] : [];
  }));
  return candidates;
}

export function fetchPicks(card: MembershipCard, wallIds: readonly string[]): Promise<Picks | undefined> {
  const { favorites, experience, moods } = card;
  const candidates = wallIds.map(getTitle).map(({ id, title, themes, fame, blurb }) => ({
    id, title, themes: [...themes], fame, summary: blurb,
  }));
  const request: PicksRequest = { favorites: [...favorites], experience, moods: [...moods], candidates };
  return postJson("/api/recommendations", request, PicksSchema);
}
