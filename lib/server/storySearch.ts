import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import type { AnimeTitle } from "@/lib/catalog/types";
import { nameKey } from "@/lib/names";
import { dislikedVectors, likedVectors, PackedVectorSchema, type Taste } from "@/lib/taste/taste";
import { closest, DIMENSIONS, pack, storyMatch, unpack, type PackedVector, type Vector } from "@/lib/taste/vectors";
import type { FavoriteStory } from "./favorites";
import { embed } from "./openai";
import { EMBEDDING_MODEL, storyText } from "./storyText";

/**
 * Finds anime whose stories are like someone's favorites. The index holds about as many titles as Wikipedia
 * describes, so comparing all of them takes milliseconds and a vector database would only add a network call.
 * scripts/build-anime-index.mjs makes it from Wikidata and Wikipedia.
 */

const AverageSchema = z.array(z.number()).length(DIMENSIONS);
const IndexSchema = z.object({
  model: z.literal(EMBEDDING_MODEL),
  averages: z.object({ title: AverageSchema, favorite: AverageSchema }),
  rows: z.array(z.tuple([z.int(), z.string(), z.string(), z.literal([0, 1]), z.int().nullable(), PackedVectorSchema])),
});

interface StoryIndex {
  averages: z.infer<typeof IndexSchema>["averages"];
  stories: Array<{ anilistId: number; title: string; isFilm: boolean; episodes: number | null; vector: Vector }>;
}

let index: Promise<StoryIndex> | undefined;

function loadIndex(): Promise<StoryIndex> {
  index ??= readFile(join(process.cwd(), "data/anime-index.json"), "utf8")
    .then((json) => {
      const { averages, rows } = IndexSchema.parse(JSON.parse(json));
      return {
        averages,
        stories: rows.map(([anilistId, title, , isFilm, episodes, vector]) =>
          ({ anilistId, title, isFilm: isFilm === 1, episodes, vector: unpack(vector) })),
      };
    })
    .catch((error: unknown) => {
      index = undefined;
      throw error;
    });
  return index;
}

/** The AniList id and name of everything in the index. */
export async function indexedTitles(): Promise<Array<[number, string]>> {
  return (await loadIndex()).stories.map(({ anilistId, title }) => [anilistId, title]);
}

/** Subtracts what all texts of a kind have in common, which would otherwise make some titles look like everything. */
async function embedStories(kind: keyof StoryIndex["averages"], texts: readonly string[]): Promise<PackedVector[]> {
  const [{ averages }, embeddings] = await Promise.all([loadIndex(), embed(texts)]);
  return embeddings.map((values) => pack(values.map((value, position) => value - averages[kind][position])));
}

/** By the favorite's name. */
export async function embedFavorites(favorites: readonly FavoriteStory[]): Promise<Record<string, PackedVector>> {
  const vectors = await embedStories("favorite", favorites.map(({ themes, essence }) => storyText(themes, essence)));
  return Object.fromEntries(favorites.map(({ name }, position) => [name, vectors[position]]));
}

/** By title id. */
export async function embedTitles(titles: readonly AnimeTitle[]): Promise<Record<string, PackedVector>> {
  const vectors = await embedStories("title", titles.map(({ themes, blurb }) => storyText(themes, blurb)));
  return Object.fromEntries(titles.map(({ id }, position) => [id, vectors[position]]));
}

const LEARNED_SHARE = 0.4;

interface StoryQuery {
  favorites: readonly Vector[];
  taste: Taste;
  wantsFilm: boolean;
  episodes: { min: number; max: number };
  skipIds: ReadonlySet<number>;
  /** Favorites and titles they have seen, which would otherwise be their own best match. */
  skipNames: readonly string[];
}

/** The AniList ids of the closest stories, best first. */
export async function findStoriesLike(query: StoryQuery, limit: number): Promise<number[]> {
  if (!query.favorites.length) return [];
  const { stories } = await loadIndex();
  const names = new Set(query.skipNames.map(nameKey));
  const [liked, disliked] = [likedVectors(query.taste), dislikedVectors(query.taste)];
  const { min, max } = query.episodes;

  return stories
    .filter(({ anilistId, title, isFilm, episodes }) =>
      isFilm === query.wantsFilm && !query.skipIds.has(anilistId) && !names.has(nameKey(title))
      && (isFilm || episodes === null || (episodes >= min && episodes <= max)))
    .map(({ anilistId, vector }) => ({
      anilistId,
      score: storyMatch(vector, query.favorites) + (closest(vector, liked) - closest(vector, disliked)) * LEARNED_SHARE,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ anilistId }) => anilistId);
}
