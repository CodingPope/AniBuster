import { BRAND_NAME } from "@/lib/brand";
import { getTitle } from "@/lib/catalog";
import { formatHours } from "@/lib/catalog/describe";
import type { StoreSession } from "./session";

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
