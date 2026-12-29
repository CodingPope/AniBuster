export const THEMES = [
  "Action", "Coming of age", "Crime", "Dark", "Epic", "Fantasy", "Feel-good",
  "Found family", "Funny", "Horror", "Music", "Mystery", "Psychological",
  "Revenge", "Romance", "Sci-fi", "Slow burn", "Sports", "Stylish",
  "Supernatural", "Tearjerker", "Twisty", "War", "Workplace",
] as const;
export type Theme = (typeof THEMES)[number];

export type ContentWarning =
  | "Gore"
  | "Self-harm or suicide"
  | "Sexual content"
  | "Violence"
  | "Violence toward children";

/** Whether the anime tells its whole story, which is not the same as "finished airing". */
export type StoryStatus = "complete" | "ongoing" | "unfinished";

export type ArtName =
  | "ball" | "bolt" | "car" | "city" | "clock" | "eye" | "flame" | "flower"
  | "gear" | "house" | "moon" | "note" | "skull" | "snow" | "star" | "sword"
  | "tree" | "wave";

export interface AnimeTitle {
  id: string;
  title: string;
  year: number;
  /** 1 means it is a film. */
  episodes: number;
  /** Shown instead of the exact count for shows that are still adding episodes. */
  episodesLabel?: string;
  minutesPerEpisode: number;
  status: StoryStatus;
  /** 1 is famous, 3 is lesser known. */
  fame: 1 | 2 | 3;
  beginnerFriendly: boolean;
  dubbed: boolean;
  art: ArtName;
  /** Most defining themes first. The first two count for more when matching. */
  themes: readonly Theme[];
  warnings: readonly ContentWarning[];
  blurb: string;
  /** The one-line reason a staff member would give for picking it. */
  staffLine: string;
  whereToStart?: string;
}

export interface WesternFavorite {
  title: string;
  type: "TV" | "Movie";
  themes: readonly Theme[];
}

/** Anything a person can name as a favorite: a show, a movie or an anime. */
export interface Favorite {
  title: string;
  type: "TV" | "Movie" | "Anime";
  themes: readonly Theme[];
}
