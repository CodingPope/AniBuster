/**
 * Shows you pairs from the last eval and saves which you prefer, so the judge can be checked against a person.
 *
 *   npm run eval:label
 *
 * You aren't told who picked which set. Stop any time with Ctrl+C and carry on later.
 */
import { randomInt } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";

const GOAL = 20;
const LABELS = "evals/labels.json";
const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));

const { cards, titles } = await readJson(".cache/evals/latest.json").catch(() => {
  console.error("Run npm run eval first.");
  process.exit(1);
});
const labels = await readJson(LABELS).catch((error) => {
  if (error.code === "ENOENT") return [];
  throw error;
});

const done = new Set(labels.map(({ name }) => name));
// The AI against each of the others in turn. Cards where both picked the same titles have nothing to compare.
const pairs = cards
  .map(({ name, card, picks }, index) => ({ name, card, sets: [picks.ai, index % 2 ? picks.themes : picks.embeddings] }))
  .filter(({ name, sets: [a, b] }) => !done.has(name) && a.join() !== b.join());

const input = createInterface({ input: process.stdin, output: process.stdout });
input.on("close", () => process.exit(0));
const show = (heading, ids) => {
  console.log(`\n  ${heading}`);
  ["Safe bet", "Wild card", "Hidden gem"].forEach((role, slot) => {
    const { title, year, themes, blurb } = titles[ids[slot]];
    console.log(`  ${role}: ${title} (${year}), ${themes.join(", ")}\n    ${blurb}`);
  });
};

for (const { name, card, sets } of pairs) {
  if (labels.length >= GOAL) break;
  const [first, second] = randomInt(2) ? sets : [...sets].reverse();
  console.log(`\n${"=".repeat(70)}\n${labels.length + 1} of ${GOAL}. They love ${card.favorites.join(", ")}.`);
  console.log(`Anime seen before: ${card.experience}.${card.moods.length ? ` In the mood for: ${card.moods.join(", ")}.` : ""}`);
  show("SET 1", first);
  show("SET 2", second);
  let answer;
  while (!["1", "2", "t"].includes(answer)) {
    answer = (await input.question("\nWhich would they be happier with? 1, 2 or t for a tie: ")).trim().toLowerCase();
  }
  labels.push({ name, card, first, second, better: { 1: "first", 2: "second", t: "tie" }[answer] });
  await writeFile(LABELS, `${JSON.stringify(labels, null, 2)}\n`);
}
console.log(`\n${labels.length} saved in ${LABELS}. Now run npm run eval:judge.`);
input.close();
