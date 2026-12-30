import type { Redis } from "@upstash/redis";
import { TITLES, type AnimeTitle } from "@/lib/catalog";
import { indexedTitles } from "./storySearch";

/** Official names by AniList id, so prompts never contain a name that only the browser vouches for. */

const KEPT_SECONDS = 60 * 60 * 24 * 30;
const nameKeyFor = (anilistId: number) => `ani-buster:title-name:v1:${anilistId}`;

async function knownNames(): Promise<Map<number, string>> {
  const indexed = await indexedTitles().catch(() => []); // the story search reports this already
  return new Map([...indexed, ...TITLES.map(({ anilistId, title }) => [anilistId, title] as const)]);
}

/** Leaves out ids we have never confirmed. */
export async function officialNames(ids: readonly number[], redis: Redis): Promise<ReadonlyMap<number, string>> {
  const names = await knownNames();
  const unknown = ids.filter((id) => !names.has(id));
  if (unknown.length) {
    try {
      const saved = await redis.mget<unknown[]>(unknown.map(nameKeyFor));
      saved.forEach((name, index) => {
        if (name !== null) names.set(unknown[index], String(name)); // Upstash turns a title like "86" into a number
      });
    } catch (error) {
      console.warn("Continuing without some title names:", error);
    }
  }
  return names;
}

/** Remembers titles AniList has confirmed, for when they come back as something a visitor liked or has seen. */
export async function rememberNames(titles: readonly AnimeTitle[], redis: Redis): Promise<void> {
  const names = await knownNames();
  const unknown = titles.filter(({ anilistId }) => !names.has(anilistId));
  if (!unknown.length) return;
  const save = redis.pipeline();
  for (const { anilistId, title } of unknown) save.set(nameKeyFor(anilistId), title, { ex: KEPT_SECONDS });
  await save.exec().catch((error: unknown) => console.warn("Title names could not be saved:", error));
}
