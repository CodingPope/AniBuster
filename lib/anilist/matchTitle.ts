import { z } from "zod";
import { nameKey } from "@/lib/names";
import type { Suggestion } from "@/lib/recommendations/schema";

export const SearchResultSchema = z.object({
  id: z.number(),
  format: z.string().nullable(),
  title: z.object({ english: z.string().nullable(), romaji: z.string().nullable() }),
  synonyms: z.array(z.string().nullable()).nullable(),
  startDate: z.object({ year: z.number().nullable() }),
});
export type SearchResult = z.infer<typeof SearchResultSchema>;

const WATCHABLE = ["TV", "TV_SHORT", "MOVIE", "ONA", "OVA"];

/** Finds the entry the AI meant, or nothing if AniList has no convincing match. */
export function matchSuggestion({ title, year }: Suggestion, results: readonly SearchResult[]): number | undefined {
  const wanted = nameKey(title);
  const isClose = (result: SearchResult) => Math.abs((result.startDate.year ?? 0) - year) <= 1;
  const namesOf = (result: SearchResult) =>
    [result.title.english, result.title.romaji, ...(result.synonyms ?? [])].flatMap((name) => (name ? [nameKey(name)] : []));

  const watchable = results.filter(({ format }) => format && WATCHABLE.includes(format));
  const exact = watchable.filter((result) => namesOf(result).includes(wanted));
  const partial = watchable.filter((result) =>
    isClose(result) && namesOf(result).some((name) => name && (name.includes(wanted) || wanted.includes(name))));
  return (exact.find(isClose) ?? partial[0] ?? exact[0])?.id;
}
