import { z } from "zod";
import type { Listing } from "@/lib/catalog/types";
import { SERVICES, type Service } from "@/lib/streaming/schema";

export const LINK_FIELDS = "externalLinks { site url type isDisabled }";

export const ExternalLinksSchema = z
  .array(
    z.object({
      site: z.string(),
      url: z.string().nullable(),
      type: z.string().nullable(),
      isDisabled: z.boolean().nullable(),
    }),
  )
  .nullable();

/** AniList's names for services we call something else. */
const OUR_NAMES: Partial<Record<string, Service>> = {
  "Amazon Prime Video": "Prime Video", "Disney Plus": "Disney+", Max: "HBO Max", "Tubi TV": "Tubi",
};

/** Sites that don't serve the US. */
const FOREIGN_SITES = ["Bilibili", "Bilibili TV", "iQ", "Niconico Video", "WeTV"];

const serviceFor = (site: string) => OUR_NAMES[site] ?? SERVICES.find((service) => service === site);

function secureUrl(value: string | null): URL | undefined {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol === "http:") url.protocol = "https:";
  return url.protocol === "https:" ? url : undefined;
}

/** One link per US service, best known first, and whether AniList lists any service we don't know. */
export function streamingOn(links: z.infer<typeof ExternalLinksSchema>): Pick<Listing, "streaming" | "hasOtherStreaming"> {
  const byService = new Map<Service, string>();
  let hasOtherStreaming = false;
  for (const { site, url: value, type, isDisabled } of links ?? []) {
    const service = serviceFor(site);
    const url = secureUrl(value);
    if (type !== "STREAMING" || isDisabled || !url || url.hostname.endsWith(".jp") || FOREIGN_SITES.includes(site)) continue;
    if (!service) hasOtherStreaming = true;
    else if (!byService.has(service)) byService.set(service, url.href);
  }
  const streaming = SERVICES.flatMap((site) => {
    const url = byService.get(site);
    return url ? [{ site, url }] : [];
  });
  return { streaming, hasOtherStreaming };
}
