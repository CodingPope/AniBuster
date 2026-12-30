import { nameKey } from "@/lib/names";
import type { TitleOption } from "@/lib/titleSearch";
import { FAVORITES, TITLES } from "./index";

const animeByName = new Map(
  TITLES.flatMap(({ title, alsoKnownAs = [], isFilm, year }) =>
    [title, ...alsoKnownAs].map((name) => [nameKey(name), { isFilm, year }] as const)),
);

const isSameYear = (a: number, b: number | null | undefined) => !b || Math.abs(a - b) <= 1;

/** Whether a favorite says which version it is, such as "Monster (2003 movie)". */
export function isLabeled(favorite: string): boolean {
  return /\((\d{4} )?(movie|TV show)\)$/.test(favorite);
}

function withLabel(option: TitleOption): TitleOption {
  const kind = option.type === "Movie" ? "movie" : "TV show";
  return { ...option, title: `${option.title} (${option.year ? `${option.year} ` : ""}${kind})` };
}

/**
 * Adds the downloaded titles to our own. The card only stores names, so a movie or show that
 * shares its name with a different anime gets a label. Without it, the anime would be left off the wall.
 * When a movie and a show share a name, the better known one keeps it and the other gets a label.
 */
export function mergeOptions(downloaded: readonly TitleOption[]): TitleOption[] {
  const keyOf = ({ title, type }: TitleOption) => `${nameKey(title)}|${type}`;
  const known = new Set(FAVORITES.map(keyOf));
  const animeYears = new Map(
    downloaded.filter(({ type }) => type === "Anime").map(({ title, year }) => [nameKey(title), year]),
  );

  const taken = new Set(FAVORITES.map(({ title }) => nameKey(title)));
  const labelIfTaken = (option: TitleOption): TitleOption => {
    const name = nameKey(option.title);
    if (taken.has(name)) return withLabel(option);
    taken.add(name);
    return option;
  };

  return [...FAVORITES, ...downloaded.flatMap((option) => {
    if (known.has(keyOf(option))) return [];
    if (option.type === "Anime") return animeByName.has(nameKey(option.title)) ? [] : [option];

    const sample = animeByName.get(nameKey(option.title));
    if (sample) {
      const isSame = sample.isFilm === (option.type === "Movie") && isSameYear(sample.year, option.year);
      return isSame ? [] : [withLabel(option)];
    }
    if (!animeYears.has(nameKey(option.title))) return [labelIfTaken(option)];
    const animeYear = animeYears.get(nameKey(option.title));
    const isSame = option.type === "TV" && (!animeYear || isSameYear(animeYear, option.year));
    return isSame ? [] : [withLabel(option)];
  })];
}
