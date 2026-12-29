import { z } from "zod";
import type { StreamingLink } from "@/lib/catalog/types";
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

const serviceFor = (site: string) => OUR_NAMES[site] ?? SERVICES.find((service) => service === site);

function secureUrl(value: string | null): URL | undefined {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol === "http:") url.protocol = "https:";
  return url.protocol === "https:" ? url : undefined;
}

/** One link per US service, best known first. AniList also lists sites for other countries. */
export function streamingLinks(links: z.infer<typeof ExternalLinksSchema>): StreamingLink[] {
  const byService = new Map<Service, string>();
  for (const { site, url: value, type, isDisabled } of links ?? []) {
    const service = serviceFor(site);
    const url = secureUrl(value);
    if (type !== "STREAMING" || isDisabled || !service || !url || url.hostname.endsWith(".jp")) continue;
    if (!byService.has(service)) byService.set(service, url.href);
  }
  return SERVICES.flatMap((site) => {
    const url = byService.get(site);
    return url ? [{ site, url }] : [];
  });
}
