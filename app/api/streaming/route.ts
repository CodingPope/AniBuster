import { z } from "zod";
import { STREAMING_CHECKS_PER_DAY } from "@/lib/dailyLimit";
import { aiEndpoint } from "@/lib/server/aiEndpoint";
import { searchWeb } from "@/lib/server/openai";
import { SERVICES, StreamingReportSchema, StreamingRequestSchema } from "@/lib/streaming/schema";

export const runtime = "nodejs";

const OTHER = "Other";
const FindingsSchema = z.strictObject({ services: z.array(z.enum([...SERVICES, OTHER])), sourceUrl: z.string() });

const INSTRUCTIONS = `Search the web for where the anime in the user's JSON streams in the United States right now,
with a subscription or free with ads. Prefer its page on justwatch.com/us.
- Make sure the page is about the anime with that title and year, not a remake or a live action version.
- Leave out renting and buying. Leave out add-on channels sold inside another service, but list the service itself if it has the title.
- Use "${OTHER}" for a service that isn't in the list of options.
- Return no services only if a page says it isn't streaming.
- sourceUrl is the page that lists the services.`;

/** The address without tracking codes or a trailing slash, which vary for the same page. */
function pageOf(address: string): string | undefined {
  if (!URL.canParse(address)) return;
  const { protocol, hostname, pathname } = new URL(address);
  if (protocol === "https:") return `https://${hostname}${pathname.replace(/\/$/, "")}`;
}

function findSource(claimed: string, sources: readonly string[]): string | undefined {
  const page = pageOf(claimed);
  return page && sources.map(pageOf).find((source) => source === page);
}

/** Where a title streams in the US, from a web search. */
export const POST = aiEndpoint({
  name: "streaming",
  input: StreamingRequestSchema,
  output: StreamingReportSchema,
  answersPerDay: STREAMING_CHECKS_PER_DAY,
  requestsPerMinute: 20, // three picks at a time, plus swaps
  cacheSeconds: 60 * 60 * 24 * 3,
  async answer(request) {
    const { answer, sources } = await searchWeb({
      name: "streaming_services",
      instructions: INSTRUCTIONS,
      data: request,
      answer: FindingsSchema,
    });
    // Models can invent addresses, so only link to a page the search really returned.
    const sourceUrl = findSource(answer.sourceUrl, sources);
    if (!sourceUrl) throw new Error("The answer didn't come from a page in the search results");
    return {
      result: {
        services: SERVICES.filter((service) => answer.services.includes(service)),
        hasOthers: answer.services.includes(OTHER),
        sourceUrl,
      },
      canCache: true,
    };
  },
});
