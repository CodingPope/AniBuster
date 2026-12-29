import { BRAND_NAME } from "@/lib/brand";
import { getTitle } from "@/lib/catalog";
import { formatHours } from "@/lib/catalog/describe";
import type { Pick, StoreSession } from "./session";

/** Plain text version of the receipt, for pasting into a chat. */
export function receiptText({ picks, lockedId, stocked }: StoreSession): string {
  const lines = picks.flatMap((pick) => {
    if (!pick) return [];
    const title = getTitle(pick.titleId);
    const marker = pick.titleId === lockedId ? " *watching this one*" : "";
    return [`${pick.role}: ${title.title} (${formatHours(title).toLowerCase()})${marker}`];
  });
  return [`My ${BRAND_NAME} picks`, ...lines, `Picked from ${stocked.length} titles on my wall`].join("\n");
}

const CHOOSERS: ReadonlyArray<{ chosenBy: Pick["chosenBy"]; name: string }> = [
  { chosenBy: "ai", name: "AI" },
  { chosenBy: "matching", name: "simple theme matching" },
  { chosenBy: "you", name: "you" },
];

/** Says where the titles came from and who chose the picks that are on the shelf now. */
export function howPicked({ picks, stockedBy }: StoreSession): string {
  const wall = stockedBy === "ai"
    ? "AI suggested titles for your card, and code checked new ones on AniList."
    : "The titles on your wall came from our samples.";
  const counts = CHOOSERS.flatMap(({ chosenBy, name }) => {
    const count = picks.filter((pick) => pick?.chosenBy === chosenBy).length;
    return count ? [{ name, count }] : [];
  });
  if (!counts.length) return wall;
  if (counts.length === 1) {
    const [{ name }] = counts;
    return `${wall} ${name[0].toUpperCase()}${name.slice(1)} chose all of your picks from it.`;
  }
  const shares = counts.map(({ name, count }) => `${name} chose ${count}`);
  return `${wall} Of your picks, ${shares.slice(0, -1).join(", ")} and ${shares.at(-1)}.`;
}
