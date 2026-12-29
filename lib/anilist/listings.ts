import { z } from "zod";
import { TITLES, type Listing } from "@/lib/catalog";
import { AniListError, queryAniList } from "./client";
import { ExternalLinksSchema, LINK_FIELDS, streamingOn } from "./streaming";
import { validEntries } from "./validEntries";

/** Listings and streaming links for the sample titles, by title id. */
export type Listings = Readonly<Partial<Record<string, Listing>>>;

const ONE_DAY_IN_SECONDS = 60 * 60 * 24;
const DEFAULT_RETRY_SECONDS = 60;
const PAGE_SIZE = 50; // the most AniList returns per page

const EntrySchema = z.object({
  id: z.number(),
  coverImage: z.object({ extraLarge: z.url() }),
  externalLinks: ExternalLinksSchema,
});
const ResponseSchema = z.object({
  data: z.record(z.string(), z.object({ media: z.array(z.unknown()) })),
});

/** Asks for every page at once, so the whole catalog costs one request. */
function buildQuery(pageCount: number): string {
  const pages = Array.from(
    { length: pageCount },
    (_, index) =>
      `page${index + 1}: Page(page: ${index + 1}, perPage: ${PAGE_SIZE}) {
        media(id_in: $ids, type: ANIME) { id coverImage { extraLarge } ${LINK_FIELDS} }
      }`,
  );
  return `query ($ids: [Int]) { ${pages.join("\n")} }`;
}

async function requestListings(): Promise<Listings> {
  const response = await queryAniList(
    buildQuery(Math.ceil(TITLES.length / PAGE_SIZE)),
    { ids: TITLES.map(({ anilistId }) => anilistId) },
    { next: { revalidate: ONE_DAY_IN_SECONDS } },
  );
  const { data } = ResponseSchema.parse(response);
  const listings = new Map(
    Object.values(data).flatMap(({ media }) =>
      validEntries(media, EntrySchema).map(({ id, coverImage, externalLinks }): [number, Listing] => [
        id,
        { coverUrl: coverImage.extraLarge, ...streamingOn(externalLinks) },
      ]),
    ),
  );
  return Object.fromEntries(
    TITLES.flatMap(({ id, anilistId }) => {
      const listing = listings.get(anilistId);
      return listing ? [[id, listing]] : [];
    }),
  );
}

// Next's fetch cache is skipped in development on a hard refresh and never holds
// failures, so this also remembers the last answer to stay under the rate limit.
let latest: Listings = {};
let nextRequestAt = 0;
let pending: Promise<Listings> | undefined;

async function refreshListings(): Promise<Listings> {
  let waitSeconds = ONE_DAY_IN_SECONDS;
  try {
    latest = await requestListings();
  } catch (error) {
    waitSeconds = error instanceof AniListError ? error.retryAfterSeconds : DEFAULT_RETRY_SECONDS;
    console.warn("AniList listings could not be loaded:", error);
  }
  nextRequestAt = Date.now() + waitSeconds * 1000;
  return latest;
}

/** Returns the last known listings, or none, when AniList is unavailable. Cases then show drawn art. */
export async function fetchListings(): Promise<Listings> {
  if (Date.now() < nextRequestAt) return latest;
  pending ??= refreshListings().finally(() => {
    pending = undefined;
  });
  return pending;
}
