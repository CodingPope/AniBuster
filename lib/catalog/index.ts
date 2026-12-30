import { WESTERN_FAVORITES } from "./favorites";
import { TITLES } from "./titles";
import { nameKey } from "@/lib/names";
import type { AnimeTitle, Favorite } from "./types";

export * from "./types";
export { TITLES };

const titlesById = new Map<string, AnimeTitle>(TITLES.map((title) => [title.id, title]));

/** Adds titles found on AniList, so screens can look them up like any other. */
export function registerTitles(titles: readonly AnimeTitle[]): void {
  for (const title of titles) titlesById.set(title.id, title);
}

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

type KnownFavorite = Pick<Favorite, "title" | "themes">;
const favoritesByName = new Map<string, KnownFavorite>();
for (const favorite of FAVORITES) {
  const name = nameKey(favorite.title);
  if (!favoritesByName.has(name)) favoritesByName.set(name, favorite);
}

/** Adds favorites the AI recognized, so theme matching can use them too. */
export function registerFavorites(favorites: readonly KnownFavorite[]): void {
  for (const favorite of favorites) favoritesByName.set(nameKey(favorite.title), favorite);
}

/** Returns undefined for favorites we have no themes for. */
export function findFavorite(name: string): KnownFavorite | undefined {
  return favoritesByName.get(nameKey(name));
}
