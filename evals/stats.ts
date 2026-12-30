/** The arithmetic behind the evals. None of it calls the AI. */

/** For the first set: 1 is a win, 0 a loss and 0.5 a tie. */
export type Score = 0 | 0.5 | 1;

export const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / (values.length || 1);

/** Always the same numbers for the same seed (mulberry32), so a report doesn't change unless the results do. */
function randomFrom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

/**
 * How far the average could be off by luck. It draws the same number of cards again and again, with repeats, and
 * returns the range that 95% of those averages fall in. If 0.5 is inside, neither side has been shown to be better.
 */
export function likelyRange(values: readonly number[], draws = 5000): [low: number, high: number] {
  if (!values.length) return [0, 1];
  const random = randomFrom(1);
  const averages = Array.from({ length: draws }, () => average(values.map(() => values[Math.floor(random() * values.length)])));
  averages.sort((a, b) => a - b);
  return [averages[Math.floor(draws * 0.025)], averages[Math.floor(draws * 0.975)]];
}

/** Combines the verdicts from both orders. The judge only prefers a set if it does so on balance, wherever it is shown. */
export function settle(shownFirst: Score, shownSecond: Score): Score {
  const total = shownFirst + shownSecond;
  if (total === 1) return 0.5;
  return total > 1 ? 1 : 0;
}

export type Verdict = "in favor" | "against" | "unclear";

export function verdictOn([low, high]: readonly [number, number]): Verdict {
  if (low > 0.5) return "in favor";
  return high < 0.5 ? "against" : "unclear";
}
