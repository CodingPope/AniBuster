import { WESTERN_FAVORITES } from "./favorites";
import { TITLES } from "./titles";
import type { AnimeTitle, Favorite } from "./types";

export * from "./types";
export { TITLES };

const titlesById = new Map(TITLES.map((title) => [title.id, title]));

export function getTitle(id: string): AnimeTitle {
  const title = titlesById.get(id);
  if (!title) throw new Error(`Unknown title id: ${id}`);
  return title;
}

export const ANIME_FAVORITES: readonly Favorite[] = TITLES.map(
  ({ title, themes }) => ({ title, type: "Anime", themes }),
);

export const FAVORITES: readonly Favorite[] = [
  ...WESTERN_FAVORITES,
  ...ANIME_FAVORITES,
];

const favoritesByName = new Map<string, Favorite>();
for (const favorite of FAVORITES) {
  const name = favorite.title.toLowerCase();
  if (!favoritesByName.has(name)) favoritesByName.set(name, favorite);
}

/** Returns undefined for favorites people typed in that we have no data for. */
export function findFavorite(name: string): Favorite | undefined {
  return favoritesByName.get(name.toLowerCase());
}
