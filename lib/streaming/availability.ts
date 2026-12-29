import type { Listing } from "@/lib/catalog/types";
import type { Service, StreamingReport } from "./schema";

export type StreamingLookup =
  | { status: "checking" }
  | { status: "failed" }
  | { status: "found"; report: StreamingReport };

export interface ServiceLink {
  site: Service;
  /** Missing when we know the service has it, but not the exact page. */
  url?: string;
}

export type Availability =
  | { status: "checking" }
  | { status: "not streaming" }
  /** No services means it's only on ones we don't have a name for, which the source lists. */
  | { status: "confirmed"; services: readonly ServiceLink[]; sourceUrl: string }
  /** AniList's links alone. They may not work in the US, and there may be none. */
  | { status: "unconfirmed"; services: readonly ServiceLink[] };

/**
 * Combines the AI's search with AniList's links. The search knows what works in the US,
 * and AniList has the direct links. A search that finds nothing only counts if AniList agrees,
 * because wrongly saying "not streaming" would put people off a good pick. No listing means
 * AniList couldn't be reached, which isn't agreement.
 */
export function availabilityOf(lookup: StreamingLookup, listing: Listing | undefined): Availability {
  const links = listing?.streaming ?? [];
  if (lookup.status === "checking") return { status: "checking" };
  if (lookup.status === "failed") return { status: "unconfirmed", services: links };

  const { services, hasOthers, sourceUrl } = lookup.report;
  if (services.length || hasOthers) {
    return {
      status: "confirmed",
      services: services.map((site) => ({ site, url: links.find((link) => link.site === site)?.url })),
      sourceUrl,
    };
  }
  const isAgreed = listing && !links.length && !listing.hasOtherStreaming;
  return isAgreed ? { status: "not streaming" } : { status: "unconfirmed", services: links };
}
