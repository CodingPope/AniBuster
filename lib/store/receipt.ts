import { getTitle } from "@/lib/catalog";
import { formatEpisodes } from "@/lib/catalog/describe";
import type { Pick, StoreSession } from "./session";

export interface ReceiptLine {
  titleId: string;
  role: Pick["role"];
  title: string;
  length: string;
  isWatching: boolean;
}

/** What's printed for each pick, on screen and on the image people share. */
export function receiptLines({ picks, lockedId }: StoreSession): ReceiptLine[] {
  return picks.flatMap((pick) => {
    if (!pick) return [];
    const title = getTitle(pick.titleId);
    return [{
      titleId: pick.titleId, role: pick.role, title: title.title, length: formatEpisodes(title), isWatching: pick.titleId === lockedId,
    }];
  });
}

/** The order the cashier holds the picks in: the one being watched on top, or the first one when nobody chose. */
export function stackOrder({ picks, lockedId }: StoreSession): string[] {
  const ids = picks.flatMap((pick) => pick?.titleId ?? []);
  return lockedId && ids.includes(lockedId) ? [lockedId, ...ids.filter((id) => id !== lockedId)] : ids;
}

const CHOOSERS = ["ai", "matching", "you"] as const satisfies ReadonlyArray<Pick["chosenBy"]>;

/** Says where the titles came from and who chose the picks that are on the shelf now. */
export function howPicked({ picks, stockedBy }: StoreSession): string {
  const wall = stockedBy === "ai"
    ? "AI suggested titles for your card, and code checked new ones on AniList."
    : "The titles on your wall came from our samples.";
  const names: Record<Pick["chosenBy"], string> = {
    ai: "AI",
    matching: stockedBy === "ai" ? "theme and story matching" : "simple theme matching", // stories are compared with AI's help
    you: "you",
  };
  const counts = CHOOSERS.flatMap((chosenBy) => {
    const count = picks.filter((pick) => pick?.chosenBy === chosenBy).length;
    return count ? [{ name: names[chosenBy], count }] : [];
  });
  if (!counts.length) return wall;
  if (counts.length === 1) {
    const [{ name }] = counts;
    return `${wall} ${name[0].toUpperCase()}${name.slice(1)} chose all of your picks from it.`;
  }
  const shares = counts.map(({ name, count }) => `${name} chose ${count}`);
  return `${wall} Of your picks, ${shares.slice(0, -1).join(", ")} and ${shares.at(-1)}.`;
}
