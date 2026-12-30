import { it } from "vitest";
import { judge, JUDGE_MODEL } from "./judge";
import { LABELS_FILE, LabelsSchema, mapSome, readJson } from "./files";

/** Checks the judge against your own choices. Until it mostly agrees with you, its scores for the store mean little. */
it("agrees with a person", async () => {
  const labels = LabelsSchema.parse(await readJson(LABELS_FILE).catch(() => {
    throw new Error("Run npm run eval:label first.");
  }));
  const judged = await mapSome(labels, 10, async ({ name, card, first, second, better }) => {
    const { score, why } = await judge(card, first, second);
    const verdict = ({ 1: "first", 0.5: "tie", 0: "second" } as const)[score];
    return { name, you: better, judge: verdict, why };
  });
  const decided = judged.filter((pair) => pair.you !== "tie" && pair.judge !== "tie");
  const agreed = decided.filter((pair) => pair.you === pair.judge).length;
  console.log(`\n${JUDGE_MODEL} agreed with you on ${agreed} of the ${decided.length} pairs where you both chose a side.`);
  console.log(`One of you called a tie on the other ${judged.length - decided.length}. Guessing would agree about half the time.`);
  for (const pair of decided.filter(({ you, judge: other }) => you !== other)) {
    console.log(`\n"${pair.name}": you chose the ${pair.you} set, the judge the ${pair.judge}.\n  ${pair.why}`);
  }
});
