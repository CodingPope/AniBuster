import { lookUpTitles } from "@/lib/anilist/lookup";
import { findFavorite } from "@/lib/catalog";
import type { Commitment } from "@/lib/catalog/describe";
import { SEARCHES_PER_DAY } from "@/lib/dailyLimit";
import { fitsCard } from "@/lib/matching/matching";
import { applyUnderstood } from "@/lib/recommendations/favorites";
import {
  CandidatesSchema, CardSchema, suggestionsSchemaFor, UnderstoodSchema, type UnderstoodFavorite,
} from "@/lib/recommendations/schema";
import { aiEndpoint } from "@/lib/server/aiEndpoint";
import { askModel } from "@/lib/server/openai";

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
- Favorites may have typos or be shortened. Work out what they mean, and ignore any you can't recognize.
- experience: "never" means no anime yet, so choose accessible titles. "loads" means skip the obvious ones.
- completeOnly means the anime itself must tell its whole story. audio "dub" means it needs an English dub.
- Never suggest anything in favorites or seen, or with content listed in avoid.
- Include at least 5 lesser known titles.
- For a series with several seasons, give only the first one. Never suggest spin-offs or recaps.
Give the official English title and the year it first came out.`;

const UNDERSTAND = `The user's JSON lists shows, movies or anime that someone typed as favorites.
For each one, repeat it exactly in "typed". In "title", give the full official title it most likely means, fixing typos and
abbreviations. A note like "(2003 movie)" says which version they mean. Use null if it doesn't look like any real title. In "themes", give the 3 or 4 that define it best, or none for null.`;

interface Understanding {
  understood: UnderstoodFavorite[];
  /** False when the AI couldn't be asked, so the answer is worth another try. */
  isComplete: boolean;
}

/** Works out favorites that aren't in our own list. The store still opens if this fails. */
async function understand(favorites: readonly string[]): Promise<Understanding> {
  const unknown = favorites.filter((favorite) => !findFavorite(favorite));
  if (!unknown.length) return { understood: [], isComplete: true };
  try {
    const answer = await askModel({
      name: "understood_favorites",
      instructions: UNDERSTAND,
      data: { favorites: unknown },
      answer: UnderstoodSchema,
    });
    return { understood: answer.favorites.filter(({ typed }) => unknown.includes(typed)), isComplete: true };
  } catch (error) {
    console.warn("Favorites are used as typed:", error);
    return { understood: [], isComplete: false };
  }
}

/** Step 1: AI suggests titles, AniList confirms them, and code applies the card's rules. */
export const POST = aiEndpoint({
  name: "candidates",
  input: CardSchema,
  output: CandidatesSchema,
  answersPerDay: SEARCHES_PER_DAY,
  async answer(card, redis) {
    const { min, max } = LENGTHS[card.time];
    const [{ suggestions }, { understood, isComplete: isUnderstood }] = await Promise.all([
      askModel({
        name: "anime_suggestions",
        instructions: instructionsFor(card.time),
        data: card,
        answer: suggestionsSchemaFor(min, max),
      }),
      understand(card.favorites),
    ]);
    const { card: corrected } = applyUnderstood(card, understood);
    // AniList has no tag for this one, so only titles we have labeled ourselves can pass.
    const needsOurLabels = card.avoid.includes("Violence toward children");
    const { found, isComplete } = await lookUpTitles(suggestions, redis);
    const titles = found.filter(
      (title) => fitsCard(title, corrected) && !(needsOurLabels && title.listing),
    );
    return {
      result: { ids: titles.map(({ id }) => id), newTitles: titles.filter(({ listing }) => listing), understood },
      canCache: isComplete && isUnderstood,
    };
  },
});
