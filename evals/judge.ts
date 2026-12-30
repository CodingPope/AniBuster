import { z } from "zod";
import { Redis } from "@upstash/redis";
import type { MembershipCard } from "@/lib/card/card";
import { getTitle } from "@/lib/catalog";
import { askModel } from "@/lib/server/openai";
import { startTrace } from "@/lib/server/telemetry";
import { settle, type Score } from "./stats";

/** Stronger than the model that picks, and not the same one, because models tend to prefer their own work. */
export const JUDGE_MODEL = process.env.EVAL_JUDGE_MODEL || "gpt-6.1-terra";

const INSTRUCTIONS = `You judge recommendations at an anime video store. The user's JSON has a customer's card and two sets of three titles.
Decide which set this customer would be happier to take home.
- Fit matters most: how well the tone, themes and storytelling suit their favorites, and any moods they asked for.
- safeBet should be the title they are most likely to love.
- wildCard should be a surprise that still has a clear link to a favorite.
- hiddenGem should be a great match that few people know.
- The three should feel different from each other.
- experience "never" means they are new to anime, and "loads" means they know the obvious ones.
- Don't reward a title for being famous or acclaimed. The order of the sets means nothing.
In "why", compare the sets in one or two sentences. Then choose "first", "second", or "tie" if you would struggle to defend a choice.`;

const VerdictSchema = z.strictObject({ why: z.string(), better: z.enum(["first", "second", "tie"]) });
const SCORES: Record<z.infer<typeof VerdictSchema>["better"], Score> = { first: 1, tie: 0.5, second: 0 };

/** Title ids for the safe bet, the wild card and the hidden gem. */
export type PickSet = readonly string[];

function describeSet(ids: PickSet) {
  const [safeBet, wildCard, hiddenGem] = ids.map(getTitle).map(({ title, year, themes, blurb }) => ({ title, year, themes, summary: blurb }));
  return { safeBet, wildCard, hiddenGem };
}

async function compareOnce(card: MembershipCard, first: PickSet, second: PickSet) {
  const { favorites, experience, moods } = card;
  const ask = () => askModel({
    name: "judge", instructions: INSTRUCTIONS, answer: VerdictSchema, model: JUDGE_MODEL, effort: "low",
    data: { card: { favorites, experience, moods }, first: describeSet(first), second: describeSet(second) },
  });
  const trace = startTrace("judge", new Redis({ url: "", token: "" }));
  const { better, why } = await trace.run(() => ask().catch(ask)); // one more try, so a hiccup doesn't end the run
  trace.finish("answered");
  return { score: SCORES[better], why };
}

export interface Judgment {
  score: Score;
  /** The judge changed its mind when the sets traded places. */
  flipped: boolean;
  why: string;
}

/** Asks twice with the sets in each order, because judges lean toward whichever comes first. The score is for `ours`. */
export async function judge(card: MembershipCard, ours: PickSet, theirs: PickSet): Promise<Judgment> {
  if (ours.join() === theirs.join()) return { score: 0.5, flipped: false, why: "The sets are the same." };
  const [ahead, behind] = await Promise.all([compareOnce(card, ours, theirs), compareOnce(card, theirs, ours)]);
  const fromBehind = (1 - behind.score) as Score;
  return { score: settle(ahead.score, fromBehind), flipped: Math.abs(ahead.score - fromBehind) === 1, why: ahead.why };
}
