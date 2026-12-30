import type { Redis } from "@upstash/redis";
import { z } from "zod";
import { TITLES } from "@/lib/catalog";
import type { AnimeTitle } from "@/lib/catalog/types";
import { nameKey } from "@/lib/names";
import type { Suggestion } from "@/lib/recommendations/schema";
import { recordFallback } from "@/lib/server/telemetry";
import { queryAniList, requestsLeft } from "./client";
import { MEDIA_FIELDS, MediaSchema, toAnimeTitle } from "./facts";
import { matchSuggestion, SearchResultSchema } from "./matchTitle";
import { validEntries } from "./validEntries";

/** Each search counts toward the shared limit of 30 a minute, so one visitor can't use it all. */
const MAX_SEARCHES = 12;
/** Left over so details and covers still load while names are being searched. */
const RESERVED_REQUESTS = 6;
const ID_TTL_SECONDS = 60 * 60 * 24 * 30;
const NOT_FOUND = 0;

const sampleIds = new Map(
  TITLES.flatMap(({ title, alsoKnownAs = [], anilistId }) =>
    [title, ...alsoKnownAs].map((name): [string, number] => [nameKey(name), anilistId])),
);
const sampleTitles = new Map(TITLES.map((title) => [title.anilistId, title]));

const SearchResponseSchema = z.object({
  data: z.record(z.string(), z.object({ media: z.array(z.unknown()) })),
});
const SavedIdsSchema = z.array(z.number().nullable().catch(null));
const DetailsResponseSchema = z.object({ data: z.object({ Page: z.object({ media: z.array(z.unknown()) }) }) });

interface Lookup<Item> {
  found: Item[];
  /** False when a limit or an error kept us from checking everything. */
  isComplete: boolean;
}

const idKey = ({ title, year }: Suggestion) => `ani-buster:anilist-id:v1:${nameKey(title)}:${year}`;

async function search(suggestions: readonly Suggestion[]): Promise<number[]> {
  const parameters = suggestions.map((_, index) => `$s${index}: String`).join(", ");
  const searches = suggestions.map((_, index) =>
    `s${index}: Page(perPage: 6) {
      media(search: $s${index}, type: ANIME) { id format synonyms title { english romaji } startDate { year } }
    }`);
  const variables = Object.fromEntries(suggestions.map(({ title }, index) => [`s${index}`, title]));
  const { data } = SearchResponseSchema.parse(
    await queryAniList(`query (${parameters}) { ${searches.join("\n")} }`, variables, { cost: suggestions.length }),
  );
  return suggestions.map((suggestion, index) =>
    matchSuggestion(suggestion, validEntries(data[`s${index}`]?.media ?? [], SearchResultSchema)) ?? NOT_FOUND);
}

/** Finds AniList ids, searching by name only for titles nobody has been suggested before. */
async function findIds(suggestions: readonly Suggestion[], redis: Redis): Promise<Lookup<number>> {
  const ids = new Map<Suggestion, number>();
  for (const suggestion of suggestions) {
    const id = sampleIds.get(nameKey(suggestion.title));
    if (id) ids.set(suggestion, id);
  }

  const unknown = suggestions.filter((suggestion) => !ids.has(suggestion));
  if (unknown.length) {
    const saved = SavedIdsSchema.parse(await redis.mget<unknown[]>(unknown.map(idKey)));
    saved.forEach((id, index) => {
      if (id !== null) ids.set(unknown[index], id);
    });
  }

  const budget = Math.max(0, Math.min(MAX_SEARCHES, requestsLeft() - RESERVED_REQUESTS));
  const unsaved = unknown.filter((suggestion) => !ids.has(suggestion));
  if (budget < Math.min(MAX_SEARCHES, unsaved.length)) recordFallback("anilist_budget");
  const unseen = unsaved.slice(0, budget);
  if (unseen.length) {
    try {
      const found = await search(unseen);
      const save = redis.pipeline();
      found.forEach((id, index) => {
        ids.set(unseen[index], id);
        save.set(idKey(unseen[index]), id, { ex: ID_TTL_SECONDS });
      });
      await save.exec();
    } catch (error) {
      console.warn("AniList search failed, continuing with known titles:", error);
      recordFallback("anilist_search");
    }
  }
  return {
    found: [...new Set(suggestions.map((suggestion) => ids.get(suggestion) ?? NOT_FOUND))].filter(Boolean),
    isComplete: suggestions.every((suggestion) => ids.has(suggestion)),
  };
}

async function fetchTitles(ids: readonly number[]): Promise<Lookup<AnimeTitle>> {
  if (!ids.length) return { found: [], isComplete: true };
  const query = `query ($ids: [Int]) { Page(perPage: 50) { media(id_in: $ids, type: ANIME) { ${MEDIA_FIELDS} } } }`;
  try {
    const { data } = DetailsResponseSchema.parse(await queryAniList(query, { ids }));
    const found = validEntries(data.Page.media, MediaSchema).flatMap((media) => toAnimeTitle(media) ?? []);
    return { found, isComplete: true };
  } catch (error) {
    console.warn("AniList details failed, continuing with sample titles:", error);
    recordFallback("anilist_details");
    return { found: [], isComplete: false };
  }
}

const MAX_DETAILS = 50; // one page

interface TitleLookup {
  /** From the AI's suggestions, in the same order. */
  suggested: AnimeTitle[];
  /** From AniList ids we already had, in the same order. Leaves out anything the AI suggested too. */
  nearby: AnimeTitle[];
  isComplete: boolean;
}

/** Turns names and ids into real titles. Only names need a search. Anything AniList can't confirm is dropped. */
export async function lookUpTitles(
  suggestions: readonly Suggestion[], nearbyIds: readonly number[], redis: Redis,
): Promise<TitleLookup> {
  const { found: suggestedIds, isComplete } = await findIds(suggestions, redis);
  const otherIds = nearbyIds.filter((id) => !suggestedIds.includes(id));
  const fetched = await fetchTitles(
    [...suggestedIds, ...otherIds].filter((id) => !sampleTitles.has(id)).slice(0, MAX_DETAILS),
  );
  const titles = new Map([...sampleTitles, ...fetched.found.map((title) => [title.anilistId, title] as const)]);
  const titlesFor = (ids: readonly number[]) => ids.flatMap((id) => titles.get(id) ?? []);
  return { suggested: titlesFor(suggestedIds), nearby: titlesFor(otherIds), isComplete: isComplete && fetched.isComplete };
}
