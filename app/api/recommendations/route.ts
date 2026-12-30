import { SEARCHES_PER_DAY } from "@/lib/dailyLimit";
import { PicksRequestSchema, PicksSchema, picksSchemaFor } from "@/lib/recommendations/schema";
import { aiEndpoint, RejectedRequest } from "@/lib/server/aiEndpoint";
import { askModel } from "@/lib/server/openai";
import { loadSearch } from "@/lib/server/searches";

export const runtime = "nodejs";

const INSTRUCTIONS = `You work at a video store and pick exactly three different anime for a customer from the candidates.
- safeBet: the one they are most likely to love.
- wildCard: something they wouldn't have looked for, with one clear link to their taste. Choose it from the candidates with a
  favorite in connectsTo, and name that favorite. It should differ from their favorites in setting or genre.
- hiddenGem: a great match that few people know. Prefer fame 3, then 2.
The three should feel different from each other, so don't pick two with the same premise or the same main themes.
"liked" lists anime they chose here before and "disliked" ones they turned down. Use them to decide, but don't mention them.
For each pick, name the favorite it connects to and give a reason of one or two short sentences, 30 words at most.
- Choose the favorite with the clearest link. connectsTo lists good ones, closest first.
- Say what it shares with that favorite, in plain, friendly words. Name something that happens in it, not how it feels.
- Use only the candidate's summary and themes for facts about the anime. Never spoil anything or mention missing information.
- Don't start with the title or "Because", and don't use dashes or curly quotes.`;

/** Step 2: AI picks three from the titles that are on the wall. */
export const POST = aiEndpoint({
  name: "picks",
  input: PicksRequestSchema,
  output: PicksSchema,
  answersPerDay: SEARCHES_PER_DAY,
  async answer({ searchId, wallIds }, redis) {
    const search = await loadSearch(searchId, redis);
    if (!search) throw new RejectedRequest("That search is too old. Start a new one.");
    const found = new Map(search.candidates.map((candidate) => [candidate.id, candidate]));
    const candidates = wallIds.flatMap((id) => found.get(id) ?? []);
    if (candidates.length < wallIds.length) throw new RejectedRequest("Some titles weren't part of that search.");
    const basis = { ...search, candidates };
    const result = await askModel({
      name: "anime_picks",
      instructions: INSTRUCTIONS,
      data: basis,
      answer: picksSchemaFor(basis),
    });
    return { result, canCache: true };
  },
});
