import { Redis } from "@upstash/redis";
import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/recommendations/route";
import { findFavorite, getTitle, registerFavorites } from "@/lib/catalog";
import { buildPool, choosePicks, connectedFavorites, fitsCard, sameness } from "@/lib/matching/matching";
import { fetchPicks } from "@/lib/recommendations/client";
import { applyUnderstood, recognizedOnly } from "@/lib/recommendations/favorites";
import { percentile } from "@/lib/server/aiReport";
import { describeFavorites, resolveFavorites } from "@/lib/server/favorites";
import { basisOf, saveSearch } from "@/lib/server/searches";
import { embedFavorites, embedTitles } from "@/lib/server/storySearch";
import type { RequestEvent } from "@/lib/server/telemetry";
import { registerVectors, type PackedVector } from "@/lib/taste/vectors";
import { EVAL_CARDS, type EvalCard } from "./cards";
import { mapSome, RESULTS_FILE, saveJson } from "./files";
import { judge, JUDGE_MODEL, type PickSet } from "./judge";
import { average, likelyRange, verdictOn } from "./stats";

/**
 * Compares three ways of picking from the same wall: themes alone, themes with embeddings, and the AI.
 * The walls hold sample titles, so this measures the picking and not how well the store finds titles to stock.
 */

const METHODS = ["themes", "embeddings", "ai"] as const;
type Method = (typeof METHODS)[number];

const CARDS_AT_ONCE = 6;
const WALL_SIZE = 18;
const MAX_REASON_WORDS = 30;

// The browser's own code calls the endpoint, so the eval covers both ends of it.
const realFetch = globalThis.fetch;
vi.stubGlobal("fetch", (url: string | URL | Request, init?: RequestInit) => {
  if (url !== "/api/recommendations") return realFetch(url, init);
  return POST(new NextRequest("http://eval/api/recommendations", {
    method: "POST", body: init?.body as string, headers: { "x-forwarded-for": "192.0.2.1" },
  }));
});

async function prepare({ name, card: typed }: EvalCard) {
  const { resolved } = await resolveFavorites(typed.favorites);
  const { card: corrected, unrecognized } = applyUnderstood(typed, resolved);
  const card = recognizedOnly(corrected, unrecognized);
  const stories = await describeFavorites(card.favorites);
  return { name, card, stories, vectors: await embedFavorites(stories), wall: buildPool(card).slice(0, WALL_SIZE) };
}
type Prepared = Awaited<ReturnType<typeof prepare>>;

const complete = (ids: ReadonlyArray<string | undefined>): PickSet => ids.flatMap((id) => id ?? []);

/** Undefined when the answer can't be used. The store falls back to matching then, so the eval does too. */
async function pickWithAi({ card, wall, stories, vectors }: Prepared, titles: Record<string, PackedVector>) {
  const search = basisOf({
    card, named: { liked: [], disliked: [] }, titles: wall.map(getTitle), descriptions: stories, vectors: { titles, favorites: vectors },
  });
  const reply = await fetchPicks(await saveSearch(search, new Redis({ url: "", token: "" })), wall);
  if (reply.status !== "answered") return undefined;
  const { safeBet, wildCard, hiddenGem } = reply.answer;
  return [safeBet, wildCard, hiddenGem];
}

/** What code can check without asking anyone's opinion. */
function measure(runs: ReadonlyArray<{ card: Prepared["card"]; picks: PickSet }>) {
  const shareOf = (matches: (run: (typeof runs)[number]) => boolean) => average(runs.map((run) => Number(matches(run))));
  return {
    "breaks a rule": shareOf(({ card, picks }) => new Set(picks).size !== 3 || picks.some((id) => !fitsCard(getTitle(id), card))),
    "gem is lesser known": shareOf(({ picks }) => getTitle(picks[2]).fame === 3),
    "wild card connects": shareOf(({ card, picks }) => connectedFavorites(getTitle(picks[1]), card).length > 0),
    // 0 is nothing in common, 1 is nearly the same story.
    "picks alike": average(runs.map(({ picks: [a, b, c] }) =>
      average([[a, b], [a, c], [b, c]].map(([one, other]) => sameness(getTitle(one), getTitle(other)))))),
    "different titles used": new Set(runs.flatMap(({ picks }) => picks)).size,
  };
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

it("compares ways of picking", async () => {
  const samples = [...new Set(EVAL_CARDS.flatMap(({ card }) => buildPool(card)))];
  const [prepared, titles] = await Promise.all([
    mapSome(EVAL_CARDS, CARDS_AT_ONCE, prepare),
    embedTitles(samples.map(getTitle)),
  ]);
  const cards = prepared.filter(({ name, wall }) => {
    if (wall.length < 6) console.warn(`Skipping "${name}": only ${wall.length} titles fit, so there is little to choose from.`);
    return wall.length >= 6;
  });

  // As in the store, themes the AI worked out only fill in for favorites we have none for. Every method gets them.
  registerFavorites(cards.flatMap(({ stories }) => stories)
    .filter(({ name }) => !findFavorite(name)).map(({ name, themes }) => ({ title: name, themes: [...themes] })));

  // Vectors are kept in one shared place, so the themes have to go first, before there are any.
  const withThemes = cards.map(({ wall, card }) => complete(choosePicks(wall, card)));
  registerVectors({ titles, favorites: Object.assign({}, ...cards.map(({ vectors }) => vectors)) });
  const withEmbeddings = cards.map(({ wall, card }) => complete(choosePicks(wall, card)));
  const aiPicks = await mapSome(cards, CARDS_AT_ONCE, (card) => pickWithAi(card, titles));

  const picksBy: Record<Method, PickSet[]> = {
    themes: withThemes, embeddings: withEmbeddings, ai: aiPicks.map((picks, index) => picks?.map(({ candidateId }) => candidateId) ?? withEmbeddings[index]),
  };

  const matchups = [["ai", "themes"], ["ai", "embeddings"], ["embeddings", "themes"]] as const;
  const judged = await mapSome(
    matchups.flatMap(([ours, theirs]) => cards.map((_, index) => ({ ours, theirs, index }))),
    CARDS_AT_ONCE * 2,
    async (pair) => ({ ...pair, ...(await judge(cards[pair.index].card, picksBy[pair.ours][pair.index], picksBy[pair.theirs][pair.index])) }),
  );

  const table = matchups.map(([ours, theirs]) => {
    const results = judged.filter((result) => result.ours === ours && result.theirs === theirs);
    const scores = results.map(({ score }) => score);
    const range = likelyRange(scores);
    return {
      matchup: `${ours} vs ${theirs}`,
      won: scores.filter((score) => score === 1).length,
      tied: scores.filter((score) => score === 0.5).length,
      lost: scores.filter((score) => score === 0).length,
      score: percent(average(scores)),
      "likely range": range.map(percent).join(" to "),
      [`for ${ours}`]: verdictOn(range),
      "judge flipped": percent(average(results.map(({ flipped }) => Number(flipped)))),
    };
  });

  const measured = Object.fromEntries(METHODS.map((method) =>
    [method, measure(cards.map(({ card }, index) => ({ card, picks: picksBy[method][index] })))]));
  const reasons = aiPicks.flatMap((picks, index) => (picks ?? []).map((pick) => ({ ...pick, card: cards[index].card })));
  const events = (globalThis as unknown as { evalEvents: RequestEvent[] }).evalEvents;
  const costOf = (endpoint: string) => events.filter((event) => event.endpoint === endpoint)
    .flatMap(({ calls }) => calls).reduce((sum, { costUsd }) => sum + (costUsd ?? 0), 0);

  console.log(`\n${cards.length} cards, judged by ${JUDGE_MODEL}. A score of 50% is a draw.`);
  console.table(table.map(({ matchup, won, tied, lost, score, ...rest }) => {
    const { "likely range": range, "judge flipped": flipped, ...verdict } = rest;
    return { matchup, won, tied, lost, score, "likely range": range, verdict: Object.values(verdict)[0], "judge flipped": flipped };
  }));
  console.log("What code can check");
  console.table(Object.fromEntries(Object.entries(measured).map(([method, row]) => [method, {
    ...row,
    "breaks a rule": percent(row["breaks a rule"]), "gem is lesser known": percent(row["gem is lesser known"]),
    "wild card connects": percent(row["wild card connects"]), "picks alike": row["picks alike"].toFixed(2),
  }])));
  const tooLong = reasons.filter(({ reason }) => reason.split(/\s+/).length > MAX_REASON_WORDS).length;
  const unlinked = reasons.filter(({ candidateId, favorite, card }) => {
    const links = connectedFavorites(getTitle(candidateId), card);
    return links.length > 0 && !links.includes(favorite);
  }).length;
  console.log(`The AI gave no usable answer for ${aiPicks.filter((picks) => !picks).length} of ${cards.length} cards, so matching picked those.`);
  console.log(`AI reasons: ${tooLong} of ${reasons.length} are over ${MAX_REASON_WORDS} words, and ${unlinked} name a favorite the title has no clear link to.`);
  console.log(`AI picks took ${(percentile(events.filter(({ endpoint }) => endpoint === "picks").map(({ ms }) => ms), 0.5) / 1000).toFixed(1)}s (median). `
    + `Picking cost $${costOf("picks").toFixed(3)} and judging $${costOf("judge").toFixed(3)}.\n`);

  await saveJson(RESULTS_FILE, {
    judge: JUDGE_MODEL,
    cards: cards.map(({ name, card }, index) => ({
      name, card,
      picks: Object.fromEntries(METHODS.map((method) => [method, picksBy[method][index]])),
      reasons: aiPicks[index] ?? [],
    })),
    judged: judged.map(({ index, ...rest }) => ({ name: cards[index].name, ...rest })),
    titles: Object.fromEntries([...new Set(METHODS.flatMap((method) => picksBy[method].flat()))].map(getTitle)
      .map(({ id, title, year, themes, blurb }) => [id, { title, year, themes, blurb }])),
  });
  expect(measured.ai["breaks a rule"]).toBe(0);
});
