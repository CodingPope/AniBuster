import { lookUpTitles } from "@/lib/anilist/lookup";
import type { MembershipCard } from "@/lib/card/card";
import { findFavorite, getTitle, type AnimeTitle } from "@/lib/catalog";
import type { Commitment } from "@/lib/catalog/describe";
import { SEARCHES_PER_DAY } from "@/lib/dailyLimit";
import { buildPool, canOffer } from "@/lib/matching/matching";
import { applyUnderstood, meaningOf, recognizedOnly } from "@/lib/recommendations/favorites";
import { CandidatesRequestSchema, CandidatesSchema, suggestionsSchemaFor } from "@/lib/recommendations/schema";
import { aiEndpoint } from "@/lib/server/aiEndpoint";
import { describeFavorites, resolveFavorites, type FavoriteStory } from "@/lib/server/favorites";
import { askModel } from "@/lib/server/openai";
import { basisOf, saveSearch } from "@/lib/server/searches";
import { embedFavorites, embedTitles, findStoriesLike } from "@/lib/server/storySearch";
import { recordFallback } from "@/lib/server/telemetry";
import { officialNames, rememberNames } from "@/lib/server/titleNames";
import { isSettled, namedChoices, type Taste } from "@/lib/taste/taste";
import { storyMatch, unpack, type PackedVector, type Vector } from "@/lib/taste/vectors";

export const runtime = "nodejs";

/** In episodes, because the model is bad at adding up hours. AniList still has the final say. */
const LENGTHS: Record<Commitment, { rule: string; min: number; max: number }> = {
  movie: { rule: "Suggest only films, which count as 1 episode. Never suggest a series.", min: 1, max: 1 },
  short: { rule: "Suggest only series with 14 episodes or fewer. Never suggest a film.", min: 2, max: 14 },
  weeks: { rule: "Suggest only series whose first season has 16 to 37 episodes. Most have 22 to 26.", min: 16, max: 37 },
  haul: { rule: "Suggest only long series that ran for 39 episodes or more under one title.", min: 39, max: 2000 },
};

const instructionsFor = (time: Commitment) => `You suggest anime for a video store wall.
The user's JSON is their membership card. Suggest 24 different real anime series or films they would love, best match first.
- ${LENGTHS[time].rule} This matters more than anything below, even if the match is looser.
- Start each one with its real episode count. If a title you have in mind is a different length, pick another title.
- Match the tone, themes and storytelling of the favorites, and any moods.
- Fit is all that matters. Never include a title because it is famous, and be ready to say what it shares with a favorite.
- "liked" lists anime they chose here before, so lean toward what those share. "disliked" ones weren't for them, so avoid close
  relatives. They found the "tooDark" ones too dark, so go lighter than those. The favorites still matter most.
- experience: "never" means no anime yet, so choose accessible titles. "loads" means skip the obvious ones.
- completeOnly means the anime itself must tell its whole story. audio "dub" means it needs an English dub.
- Never suggest anything in favorites, seen, liked, disliked or exclude, or with content listed in avoid.
- Include at least 5 lesser known titles.
- For a series with several seasons, give only the first one. Never suggest spin-offs or recaps.
Give the official English title and the year it first came out.`;

const NEARBY_STORIES = 20;
/** Softens the gap between first and second place, so agreement between both rankings counts for more. */
const RANK_OFFSET = 10;

interface Stories {
  descriptions: FavoriteStory[];
  /** Undefined when they couldn't be made. */
  vectors?: Record<string, PackedVector>;
  nearbyIds: number[];
}

/** Describes the favorites and finds anime with similar stories. The AI's own suggestions still work if this fails. */
async function readStories(card: MembershipCard, taste: Taste, skipIds: ReadonlySet<number>): Promise<Stories> {
  let descriptions: FavoriteStory[] = [];
  try {
    descriptions = await describeFavorites(card.favorites);
    const vectors = await embedFavorites(descriptions);
    const nearbyIds = await findStoriesLike({
      favorites: Object.values(vectors).map(unpack),
      taste, skipIds, skipNames: [...card.favorites, ...card.seen],
      wantsFilm: card.time === "movie",
      episodes: LENGTHS[card.time],
    }, NEARBY_STORIES);
    return { descriptions, vectors, nearbyIds };
  } catch (error) {
    console.warn("Continuing without the story search:", error);
    recordFallback("no_story_search");
    return { descriptions, nearbyIds: [] };
  }
}

async function readTitles(titles: readonly AnimeTitle[]): Promise<Record<string, PackedVector> | undefined> {
  try {
    return await embedTitles(titles);
  } catch (error) {
    console.warn("Continuing without comparing stories:", error);
    recordFallback("no_title_vectors");
  }
}

/** Merges the AI's order with how close the stories are. Titles that do well in both come first. */
function mergeRankings(titles: readonly AnimeTitle[], suggestedCount: number, vectors: Record<string, PackedVector>, favorites: readonly Vector[]) {
  if (!favorites.length) return titles;
  const matches = new Map(titles.map(({ id }) => [id, vectors[id] ? storyMatch(unpack(vectors[id]), favorites) : 0]));
  const byStory = [...titles].sort((a, b) => (matches.get(b.id) ?? 0) - (matches.get(a.id) ?? 0));
  const scoreOf = (title: AnimeTitle) => {
    const suggestedAt = titles.indexOf(title);
    return 1 / (RANK_OFFSET + byStory.indexOf(title)) + (suggestedAt < suggestedCount ? 1 / (RANK_OFFSET + suggestedAt) : 0);
  };
  return [...titles].sort((a, b) => scoreOf(b) - scoreOf(a));
}

/** Step 1: AI and the story search suggest titles, AniList confirms them, and code applies the card's rules. */
export const POST = aiEndpoint({
  name: "candidates",
  input: CandidatesRequestSchema,
  output: CandidatesSchema,
  answersPerDay: SEARCHES_PER_DAY,
  async answer({ taste, stocked, ...card }, redis) {
    // Unclear favorites are settled first, so nothing below is based on a typo or the wrong title.
    const { resolved, isComplete: isResolved } = await resolveFavorites(card.favorites);
    const { card: corrected, unrecognized } = applyUnderstood(card, resolved);
    const basis = recognizedOnly(corrected, unrecognized);
    const settled = taste.filter((entry) => isSettled(entry, taste));
    const skipIds = new Set([...stocked, ...settled.map(({ anilistId }) => anilistId)]);
    // Prompts get our own names for these titles, not the ones the browser sent.
    const names = await officialNames([...new Set([...stocked, ...taste.map(({ anilistId }) => anilistId)])], redis);
    const named = namedChoices(taste.flatMap((entry) => {
      const title = names.get(entry.anilistId);
      return title ? [{ ...entry, title }] : [];
    }));

    const { min, max } = LENGTHS[card.time];
    const [{ suggestions }, stories] = await Promise.all([
      askModel({
        name: "anime_suggestions",
        instructions: instructionsFor(card.time),
        data: { ...basis, ...named, exclude: [...skipIds].flatMap((id) => names.get(id) ?? []) },
        answer: suggestionsSchemaFor(min, max),
      }),
      readStories(basis, taste, skipIds),
    ]);

    // AniList has no tag for this one, so only titles we have labeled ourselves can pass.
    const needsOurLabels = card.avoid.includes("Violence toward children");
    const canStock = (title: AnimeTitle) =>
      canOffer(title, corrected, taste) && !skipIds.has(title.anilistId) && !(needsOurLabels && title.listing);
    const { suggested, nearby, isComplete } = await lookUpTitles(suggestions, stories.nearbyIds, redis);
    const fromAi = suggested.filter(canStock);
    const titles = [...fromAi, ...nearby.filter(canStock)];
    await rememberNames(titles, redis);

    // The browser tops up the wall with sample titles, so it needs to be able to compare those too.
    const samples = buildPool(corrected, taste).map(getTitle).filter((title) => !titles.includes(title));
    const titleVectors = stories.vectors && await readTitles([...titles, ...samples]);
    const ranked = stories.vectors && titleVectors
      ? mergeRankings(titles, fromAi.length, titleVectors, Object.values(stories.vectors).map(unpack))
      : titles;

    const vectors = stories.vectors && titleVectors && { titles: titleVectors, favorites: stories.vectors };
    let searchId: string | null = null;
    if (basis.favorites.length) {
      try {
        const wallTitles = [...ranked, ...samples];
        searchId = await saveSearch(basisOf({ card: basis, named, titles: wallTitles, descriptions: stories.descriptions, vectors }), redis);
      } catch (error) {
        console.warn("Picks will come from theme matching:", error);
        recordFallback("search_not_saved");
      }
    }

    const themesOf = new Map(stories.descriptions.map(({ name, themes }) => [name, [...themes]]));
    const readings = new Map(resolved.map((favorite) => [favorite.typed, favorite]));
    const understood = card.favorites.filter((favorite) => !findFavorite(favorite)).flatMap((typed) => {
      const reading = readings.get(typed) ?? { typed, title: typed };
      const themes = themesOf.get(meaningOf(reading) ?? "") ?? [];
      return readings.has(typed) || themes.length ? [{ ...reading, themes }] : [];
    });
    return {
      result: {
        searchId,
        ids: ranked.map(({ id }) => id),
        newTitles: ranked.filter(({ listing }) => listing),
        understood,
        vectors: { titles: titleVectors ?? {}, favorites: stories.vectors ?? {} },
      },
      canCache: isComplete && isResolved && Boolean(titleVectors) && (searchId !== null || !basis.favorites.length),
    };
  },
});
