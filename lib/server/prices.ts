/** What OpenAI charges, in US dollars. From https://developers.openai.com/api/docs/pricing on 2026-12-30, standard tier. */

export interface Usage {
  /** Includes the cached ones. */
  inputTokens: number;
  cachedTokens: number;
  outputTokens: number;
  webSearches: number;
}

/** Per million tokens. Requests over 272,000 input tokens cost more, but ours are far smaller. */
const PRICES: Readonly<Record<string, { input: number; cached: number; output: number }>> = {
  "gpt-6-luna": { input: 0.1, cached: 0.01, output: 0.5 },
  "gpt-6.1-terra": { input: 1, cached: 0.05, output: 5 }, // judges the evals
  "text-embedding-3-large": { input: 0.13, cached: 0.13, output: 0 },
};
const WEB_SEARCH = 10 / 1000;

/** An estimate, for comparing requests. The OpenAI dashboard has the real bill. Null for a model that isn't listed above. */
export function costOf(model: string, { inputTokens, cachedTokens, outputTokens, webSearches }: Usage): number | null {
  const price = PRICES[model];
  if (!price) return null;
  const tokens = (inputTokens - cachedTokens) * price.input + cachedTokens * price.cached + outputTokens * price.output;
  return tokens / 1_000_000 + webSearches * WEB_SEARCH;
}
