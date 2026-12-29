import { SEARCHES_PER_DAY } from "@/lib/dailyLimit";
import { PicksRequestSchema, PicksSchema, picksSchemaFor } from "@/lib/recommendations/schema";
import { aiEndpoint } from "@/lib/server/aiEndpoint";
import { askModel } from "@/lib/server/openai";

export const runtime = "nodejs";

const INSTRUCTIONS = `You work at a video store and pick exactly three different anime for a customer from the candidates.
- safeBet: the one they are most likely to love.
- wildCard: something they wouldn't have looked for, with one clear link to their taste.
- hiddenGem: a great match that few people know. Prefer fame 3, then 2.
For each pick, name the favorite it connects to and give a reason of one or two short sentences, 30 words at most.
- Choose the favorite with the clearest link, and skip any you don't recognize.
- Say what it shares with that favorite, in plain, friendly words. Name something that happens in it, not how it feels.
- Use only the candidate's summary and themes for facts about the anime. Never spoil anything or mention missing information.
- Don't start with the title or "Because", and don't use dashes or curly quotes.`;

/** Step 2: AI picks three from the titles that are on the wall. */
export const POST = aiEndpoint({
  name: "picks",
  input: PicksRequestSchema,
  output: PicksSchema,
  answersPerDay: SEARCHES_PER_DAY,
  async answer(request) {
    const result = await askModel({
      name: "anime_picks",
      instructions: INSTRUCTIONS,
      data: request,
      answer: picksSchemaFor(request),
    });
    return { result, canCache: true };
  },
});
