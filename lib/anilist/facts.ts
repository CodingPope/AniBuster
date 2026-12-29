import { z } from "zod";
import type { AnimeTitle, ArtName, ContentWarning, StoryStatus, Theme } from "@/lib/catalog/types";
import { hash } from "@/lib/hash";
import { ExternalLinksSchema, LINK_FIELDS, streamingOn } from "./streaming";

/** Turns an AniList entry into one of our titles. Nothing is guessed. A title with missing facts is dropped. */

// AniList returns null voice actors unless the character's node is asked for too.
export const MEDIA_FIELDS = `
  id isAdult format status source episodes duration popularity genres
  title { english romaji } synonyms
  startDate { year }
  coverImage { extraLarge }
  description(asHtml: false)
  tags { name rank isMediaSpoiler }
  ${LINK_FIELDS}
  nextAiringEpisode { episode }
  relations { edges { relationType(version: 2) node { type format status } } }
  characters(sort: [ROLE], perPage: 3) { edges { node { id } voiceActors(language: ENGLISH) { id } } }
`;

export const MediaSchema = z.object({
  id: z.number(),
  isAdult: z.boolean().nullable(),
  format: z.string().nullable(),
  status: z.string().nullable(),
  source: z.string().nullable(),
  episodes: z.number().nullable(),
  duration: z.number().nullable(),
  popularity: z.number().nullable(),
  genres: z.array(z.string()),
  title: z.object({ english: z.string().nullable(), romaji: z.string().nullable() }),
  synonyms: z.array(z.string().nullable()).nullable(),
  startDate: z.object({ year: z.number().nullable() }),
  coverImage: z.object({ extraLarge: z.url() }),
  description: z.string().nullable(),
  tags: z.array(z.object({ name: z.string(), rank: z.number(), isMediaSpoiler: z.boolean().nullable() })),
  externalLinks: ExternalLinksSchema,
  nextAiringEpisode: z.object({ episode: z.number() }).nullable(),
  relations: z.object({
    edges: z.array(
      z.object({
        relationType: z.string().nullable(),
        node: z.object({ type: z.string().nullable(), format: z.string().nullable(), status: z.string().nullable() }),
      }),
    ),
  }),
  characters: z.object({ edges: z.array(z.object({ voiceActors: z.array(z.unknown()).nullable() })) }),
});
export type Media = z.infer<typeof MediaSchema>;

const THEME_BY_GENRE: Partial<Record<string, Theme>> = {
  Action: "Action", Comedy: "Funny", Fantasy: "Fantasy", Horror: "Horror", Music: "Music",
  Mystery: "Mystery", Psychological: "Psychological", Romance: "Romance", "Sci-Fi": "Sci-fi",
  Sports: "Sports", Supernatural: "Supernatural", Thriller: "Dark",
};
const THEME_BY_TAG: Partial<Record<string, Theme>> = {
  "Coming of Age": "Coming of age", Crime: "Crime", "Found Family": "Found family", Iyashikei: "Feel-good",
  Noir: "Dark", Revenge: "Revenge", Tragedy: "Tearjerker", War: "War", Work: "Workplace",
};
const WARNING_BY_TAG: Partial<Record<string, ContentWarning>> = {
  Gore: "Gore", Suicide: "Self-harm or suicide",
  Nudity: "Sexual content", Rape: "Sexual content", Hypersexuality: "Sexual content",
};
const GENRE_RANK = 80; // genres have no rank, so they sit among the strongest tags
const MIN_TAG_RANK = 60;
const MAX_THEMES = 5;
const MAX_BLURB_LENGTH = 320;
const FALLBACK_ART: readonly ArtName[] = ["moon", "star", "wave", "city", "eye", "gear", "flame", "bolt", "clock"];

function themesOf({ genres, tags }: Media): Theme[] {
  const ranked = [
    ...genres.map((name) => ({ theme: THEME_BY_GENRE[name], rank: GENRE_RANK })),
    ...tags
      .filter(({ rank, isMediaSpoiler }) => rank >= MIN_TAG_RANK && !isMediaSpoiler)
      .map(({ name, rank }) => ({ theme: THEME_BY_TAG[name], rank })),
  ];
  ranked.sort((a, b) => b.rank - a.rank);
  return [...new Set(ranked.flatMap(({ theme }) => theme ?? []))].slice(0, MAX_THEMES);
}

/** Includes weak and spoiler tags, because missing a warning is worse than giving one too many. */
function warningsOf({ genres, tags }: Media): ContentWarning[] {
  const warnings = tags.flatMap(({ name }) => WARNING_BY_TAG[name] ?? []);
  if (genres.includes("Ecchi")) warnings.push("Sexual content");
  return [...new Set(warnings)];
}

const isRunning = (status: string | null) => status === "RELEASING" || status === "HIATUS";

function hasRelated({ relations }: Media, relation: string, matches: (node: Media["relations"]["edges"][number]["node"]) => boolean) {
  return relations.edges.some(({ relationType, node }) => relationType === relation && matches(node));
}

function storyStatusOf(media: Media): StoryStatus {
  const hasNextPart = hasRelated(media, "SEQUEL", ({ type, status }) =>
    type === "ANIME" && (isRunning(status) || status === "NOT_YET_RELEASED"));
  if (isRunning(media.status) || hasNextPart) return "ongoing";
  if (hasRelated(media, "SOURCE", ({ status }) => isRunning(status))) return "unfinished";

  const isOneOfSeveral = ["SEQUEL", "PREQUEL"].some((relation) =>
    hasRelated(media, relation, ({ type }) => type === "ANIME"));
  const standsAlone = media.source === "ORIGINAL" || media.format === "MOVIE";
  return standsAlone && !isOneOfSeveral ? "complete" : "unknown";
}

function fameOf(popularity: number): AnimeTitle["fame"] {
  if (popularity >= 400_000) return 1;
  return popularity >= 100_000 ? 2 : 3;
}

export function cleanDescription(description: string): string {
  const text = description
    .replace(/~![\s\S]*?!~/g, "") // spoilers
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\(Source:[\s\S]*$/i, "")
    .replace(/^\s*(Note|Notes):[\s\S]*$/im, "")
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= MAX_BLURB_LENGTH) return text;
  const start = text.slice(0, MAX_BLURB_LENGTH);
  const sentences = start.match(/^[\s\S]*[.!?](?=\s)/)?.[0];
  return sentences ?? `${start.slice(0, start.lastIndexOf(" "))}...`;
}

function joinWords(words: readonly string[]): string {
  return words.length < 2 ? words.join() : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

export function toAnimeTitle(media: Media): AnimeTitle | undefined {
  const name = media.title.english ?? media.title.romaji;
  const { year } = media.startDate;
  const episodes = media.episodes ?? (media.nextAiringEpisode ? media.nextAiringEpisode.episode - 1 : 0);
  const themes = themesOf(media);
  const blurb = cleanDescription(media.description ?? "");
  const isFilm = media.format === "MOVIE";
  // A series can follow a film and still be the place to start, so films only count before other films.
  const isLaterPart = hasRelated(media, "PREQUEL", ({ format }) => format === "TV" || (isFilm && format === "MOVIE"));
  if (media.isAdult !== false || media.status === "NOT_YET_RELEASED" || isLaterPart) return;
  if (!name || !year || !episodes || !media.duration || !themes.length || !blurb) return;

  const id = `anilist-${media.id}`;
  const fame = fameOf(media.popularity ?? 0);
  const hasMoreSeasons = hasRelated(media, "SEQUEL", ({ format }) => format === "TV" || format === "ONA");
  return {
    id,
    anilistId: media.id,
    title: name,
    alsoKnownAs: [media.title.english, media.title.romaji, ...(media.synonyms ?? [])]
      .flatMap((other) => (other && other !== name ? [other] : [])),
    year,
    isFilm,
    episodes,
    episodesLabel: hasMoreSeasons ? `${episodes} episodes, then sequels` : undefined,
    minutesPerEpisode: media.duration,
    status: storyStatusOf(media),
    fame,
    beginnerFriendly: fame === 1,
    dubbed: media.characters.edges.some(({ voiceActors }) => voiceActors?.length) || null,
    art: FALLBACK_ART[hash(id) % FALLBACK_ART.length],
    themes,
    warnings: warningsOf(media),
    blurb,
    staffLine: `AniList lists it under ${joinWords(themes.slice(0, 3).map((theme) => theme.toLowerCase()))}.`,
    listing: { coverUrl: media.coverImage.extraLarge, ...streamingOn(media.externalLinks) },
  };
}
