import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { z } from "zod";
import { CardSchema } from "@/lib/recommendations/schema";

/** The last run. Not committed. label.mjs reads it too. */
export const RESULTS_FILE = ".cache/evals/latest.json";
/** Your own choices, written by label.mjs. Worth committing. */
export const LABELS_FILE = "evals/labels.json";

export const LabelsSchema = z.array(z.object({
  name: z.string(),
  card: CardSchema,
  first: z.array(z.string()).length(3),
  second: z.array(z.string()).length(3),
  better: z.enum(["first", "second", "tie"]),
}));

export async function saveJson(path: string, value: unknown) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

export const readJson = async (path: string): Promise<unknown> => JSON.parse(await readFile(path, "utf8"));

/** Runs a few at a time, so OpenAI's rate limit isn't a problem. Results keep the order of the items. */
export async function mapSome<Item, Result>(items: readonly Item[], limit: number, work: (item: Item) => Promise<Result>): Promise<Result[]> {
  const results: Result[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]);
    }
  }));
  return results;
}
