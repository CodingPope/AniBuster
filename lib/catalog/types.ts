import type { Service } from "@/lib/streaming/schema";

export const THEMES = [
  "Action", "Coming of age", "Crime", "Dark", "Epic", "Fantasy", "Feel-good",
  "Found family", "Funny", "Horror", "Music", "Mystery", "Psychological",
  "Revenge", "Romance", "Sci-fi", "Slow burn", "Sports", "Stylish",
  "Supernatural", "Tearjerker", "Twisty", "War", "Workplace",
] as const;
export type Theme = (typeof THEMES)[number];

export const CONTENT_WARNINGS = [
  "Gore", "Self-harm or suicide", "Sexual content", "Violence", "Violence toward children",
] as const;
export type ContentWarning = (typeof CONTENT_WARNINGS)[number];

/**
 * Whether the anime tells its whole story, which is not the same as "finished airing".
 * "unknown" means it finished airing but the data can't say whether the story did.
 */
export const STORY_STATUSES = ["complete", "ongoing", "unfinished", "unknown"] as const;
export type StoryStatus = (typeof STORY_STATUSES)[number];

export const ART_NAMES = [
  "ball", "bolt", "car", "city", "clock", "eye", "flame", "flower", "gear",
  "house", "moon", "note", "skull", "snow", "star", "sword", "tree", "wave",
] as const;
export type ArtName = (typeof ART_NAMES)[number];

export interface StreamingLink {
  site: Service;
  url: string;
}

/** What AniList lists for a title that we don't write ourselves. */
export interface Listing {
  coverUrl: string;
  streaming: readonly StreamingLink[];
  /** True when it also streams somewhere we don't have a name for, which may be in the US. */
  hasOtherStreaming: boolean;
}

export interface AnimeTitle {
  id: string;
  /** For a series with several seasons, this is the first one. */
  anilistId: number;
  title: string;
  /** Other official names, so a favorite is recognized under any of them. */
  alsoKnownAs?: readonly string[];
  year: number;
  isFilm: boolean;
  episodes: number;
  /** Shown instead of the exact count for shows that are still adding episodes. */
  episodesLabel?: string;
  minutesPerEpisode: number;
  status: StoryStatus;
  /** 1 is famous, 3 is lesser known. */
  fame: 1 | 2 | 3;
  beginnerFriendly: boolean;
  /** Null when AniList lists no English cast, which doesn't prove there is no dub. */
  dubbed: boolean | null;
  art: ArtName;
  /** Most defining themes first. The first two count for more when matching. */
  themes: readonly Theme[];
  warnings: readonly ContentWarning[];
  blurb: string;
  /** The one-line reason a staff member would give for picking it. */
  staffLine: string;
  whereToStart?: string;
  /** Set on titles that came from AniList rather than the sample catalog. */
  listing?: Listing;
}

/** Anything a person can name as a favorite: a show, a movie or an anime. */
export interface Favorite {
  title: string;
  type: "TV" | "Movie" | "Anime";
  themes: readonly Theme[];
}

export type WesternFavorite = Favorite & { type: "TV" | "Movie" };
