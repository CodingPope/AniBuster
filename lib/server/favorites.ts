import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { mergeOptions } from "@/lib/catalog/favoriteOptions";
import type { Theme } from "@/lib/catalog/types";
import { nameKey } from "@/lib/names";
import { DescribedSchema, ResolvedSchema, type ResolvedFavorite } from "@/lib/recommendations/schema";
import { askModel } from "./openai";
import { DESCRIBE } from "./storyText";
import { recordFallback } from "./telemetry";

const RESOLVE = `The user's JSON has "unclear", names someone typed as favorite shows, movies or anime, and "others", the rest of their favorites.
For each unclear one, repeat it exactly in "typed". In "title", give the full official title it most likely means, fixing typos and
abbreviations. When several titles share the name, choose the one that suits the others best, or the best known if that doesn't settle it.
A note like "(2003 movie)" says which version they mean. Use null if it doesn't look like any real title.`;

const RowsSchema = z.array(z.tuple([z.string(), z.string(), z.number().nullable()]));

let knownNames: Promise<ReadonlySet<string>> | undefined;

/** Every name in the favorites search box. Each stands for one title, because repeats are labeled there. */
function loadKnownNames(): Promise<ReadonlySet<string>> {
  knownNames ??= readFile(join(process.cwd(), "public/data/favorites.json"), "utf8")
    .then((json) => new Set(
      mergeOptions(RowsSchema.parse(JSON.parse(json)).map(([title, type, year]) => ({ title, type, year })))
        .map(({ title }) => nameKey(title)),
    ))
    .catch((error: unknown) => {
      knownNames = undefined;
      throw error;
    });
  return knownNames;
}

interface Resolution {
  resolved: ResolvedFavorite[];
  /** False when the AI couldn't be asked, so the answer is worth another try. */
  isComplete: boolean;
}

/** Works out what typed favorites mean. Most were chosen from the list, and those don't need to wait for the AI. */
export async function resolveFavorites(favorites: readonly string[]): Promise<Resolution> {
  try {
    const known = await loadKnownNames();
    const unclear = favorites.filter((favorite) => !known.has(nameKey(favorite)));
    if (!unclear.length) return { resolved: [], isComplete: true };
    const answer = await askModel({
      name: "resolved_favorites",
      instructions: RESOLVE,
      data: { unclear, others: favorites.filter((favorite) => !unclear.includes(favorite)) },
      answer: ResolvedSchema,
    });
    return { resolved: answer.favorites.filter(({ typed }) => unclear.includes(typed)), isComplete: true };
  } catch (error) {
    console.warn("Favorites are used as typed:", error);
    recordFallback("favorites_as_typed");
    return { resolved: [], isComplete: false };
  }
}

export interface FavoriteStory {
  name: string;
  themes: readonly Theme[];
  essence: string;
}

/** Puts what makes each favorite's story distinctive into words, so it can be compared with other stories. */
export async function describeFavorites(favorites: readonly string[]): Promise<FavoriteStory[]> {
  if (!favorites.length) return [];
  const answer = await askModel({
    name: "described_favorites", instructions: DESCRIBE, data: { favorites }, answer: DescribedSchema,
  });
  const byName = new Map(answer.favorites.map((favorite) => [nameKey(favorite.title), favorite]));
  return favorites.flatMap((name) => {
    const found = byName.get(nameKey(name));
    return found ? [{ name, themes: found.themes, essence: found.essence }] : [];
  });
}
