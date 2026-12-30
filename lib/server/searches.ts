import { randomUUID } from "node:crypto";
import type { Redis } from "@upstash/redis";
import type { MembershipCard } from "@/lib/card/card";
import { findFavorite, type AnimeTitle } from "@/lib/catalog";
import { connectedFavorites, type Knowledge } from "@/lib/matching/matching";
import { nameKey } from "@/lib/names";
import { PicksBasisSchema, type PicksBasis } from "@/lib/recommendations/schema";
import { unpack, type PackedVector } from "@/lib/taste/vectors";
import type { FavoriteStory } from "./favorites";

/**
 * Remembers what a search found, so the browser can ask for picks by id. Whatever a browser says about a title could have
 * been changed by the person using it, and it would end up in a prompt we pay for.
 */

/** Longer than an answer to the search is cached, or a saved answer could point to a search that's gone. */
const KEPT_SECONDS = 2 * 60 * 60;
const searchKey = (id: string) => `ani-buster:search:v1:${id}`;

interface Search {
  /** With favorites as the AI understood them, and without the ones it didn't recognize. */
  card: MembershipCard;
  named: { liked: string[]; disliked: string[] };
  titles: readonly AnimeTitle[];
  descriptions: readonly FavoriteStory[];
  vectors?: { titles: Readonly<Record<string, PackedVector>>; favorites: Readonly<Record<string, PackedVector>> };
}

export function basisOf({ card, named, titles, descriptions, vectors }: Search): PicksBasis {
  const { favorites, experience, moods } = card;
  const described = new Map(descriptions.map(({ name, themes }) => [nameKey(name), { title: name, themes }]));
  const unpacked = new Map(Object.entries(vectors?.favorites ?? {}).map(([name, packed]) => [name, unpack(packed)]));
  const knowledge: Knowledge = {
    favorite: (name) => findFavorite(name) ?? described.get(nameKey(name)),
    favoriteVector: (name) => unpacked.get(name),
    titleVector: (id) => {
      const packed = vectors?.titles[id];
      return packed ? unpack(packed) : undefined;
    },
  };
  return {
    favorites: [...favorites], experience, moods: [...moods], liked: named.liked, disliked: named.disliked,
    candidates: titles.map((title) => ({
      id: title.id, title: title.title, themes: [...title.themes], fame: title.fame, summary: title.blurb,
      connectsTo: connectedFavorites(title, card, knowledge),
    })),
  };
}

/** Returns the id to ask for picks with. It's random, so nobody can guess somebody else's. */
export async function saveSearch(basis: PicksBasis, redis: Redis): Promise<string> {
  const id = randomUUID();
  await redis.set(searchKey(id), basis, { ex: KEPT_SECONDS });
  return id;
}

/** Undefined when it was never saved or is too old. */
export async function loadSearch(id: string, redis: Redis): Promise<PicksBasis | undefined> {
  return PicksBasisSchema.safeParse(await redis.get(searchKey(id))).data;
}
