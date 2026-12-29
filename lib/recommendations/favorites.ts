import type { MembershipCard } from "@/lib/card/card";
import type { UnderstoodFavorite } from "./schema";

/** Swaps typed favorites for the titles they meant, and lists the ones nobody recognized. */
export function applyUnderstood(card: MembershipCard, understood: readonly UnderstoodFavorite[]) {
  const meanings = new Map(understood.map(({ typed, title }) => [typed, title]));
  const unrecognized = card.favorites.filter((favorite) => meanings.get(favorite) === null);
  const favorites = [...new Set(card.favorites.map((favorite) => meanings.get(favorite) ?? favorite))];
  return { card: { ...card, favorites }, unrecognized };
}
