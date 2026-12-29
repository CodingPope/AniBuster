import { MAX_ENTRY_LENGTH, type MembershipCard } from "@/lib/card/card";
import { isLabeled } from "@/lib/catalog/favoriteOptions";
import type { UnderstoodFavorite } from "./schema";

/** The name to show for a favorite, or null if nobody would recognize it. */
export function meaningOf({ typed, title }: UnderstoodFavorite): string | null {
  if (!title) return null;
  // Some official titles are too long for the card, and a label like "(2003 movie)" has to stay.
  return title.length > MAX_ENTRY_LENGTH || isLabeled(typed) ? typed : title;
}

/** Swaps typed favorites for the titles they meant, and lists the ones nobody recognized. */
export function applyUnderstood(card: MembershipCard, understood: readonly UnderstoodFavorite[]) {
  const meanings = new Map(understood.map((favorite) => [favorite.typed, meaningOf(favorite)]));
  const unrecognized = card.favorites.filter((favorite) => meanings.get(favorite) === null);
  const favorites = [...new Set(card.favorites.map((favorite) => meanings.get(favorite) ?? favorite))];
  return { card: { ...card, favorites }, unrecognized };
}

/** The card without favorites nobody recognized, so no reason is based on them. */
export function recognizedOnly(card: MembershipCard, unrecognized: readonly string[]): MembershipCard {
  return { ...card, favorites: card.favorites.filter((favorite) => !unrecognized.includes(favorite)) };
}
