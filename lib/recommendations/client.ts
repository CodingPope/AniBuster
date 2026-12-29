import type { MembershipCard } from "@/lib/card/card";
import { getTitle, registerFavorites, registerTitles } from "@/lib/catalog";
import { postJson } from "@/lib/postJson";
import { CandidatesSchema, PicksSchema, type Candidates, type Picks, type PicksRequest } from "./schema";

/** Titles the AI suggests for a card, and how it read the favorites. */
export async function fetchCandidates(card: MembershipCard): Promise<Candidates | undefined> {
  const candidates = await postJson("/api/candidates", card, CandidatesSchema);
  if (!candidates) return;
  registerTitles(candidates.newTitles);
  registerFavorites(candidates.understood.flatMap(({ title, themes }) => (title ? [{ title, themes }] : [])));
  return candidates;
}

interface PicksOptions {
  card: MembershipCard;
  /** Favorites the AI couldn't place, which it shouldn't base a pick on. */
  unrecognized: readonly string[];
  wallIds: readonly string[];
}

export function fetchPicks({ card, unrecognized, wallIds }: PicksOptions): Promise<Picks | undefined> {
  const { experience, moods } = card;
  const recognized = card.favorites.filter((favorite) => !unrecognized.includes(favorite));
  const favorites = recognized.length ? recognized : card.favorites;
  const candidates = wallIds.map(getTitle).map(({ id, title, themes, fame, blurb }) => ({
    id, title, themes: [...themes], fame, summary: blurb,
  }));
  const request: PicksRequest = { favorites: [...favorites], experience, moods: [...moods], candidates };
  return postJson("/api/recommendations", request, PicksSchema);
}
