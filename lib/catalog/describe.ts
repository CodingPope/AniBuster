import type { AnimeTitle, StoryStatus } from "./types";

export const STORY_STATUS: Record<StoryStatus, { label: string; detail: string }> = {
  complete: { label: "Complete story", detail: "It has a real ending." },
  ongoing: { label: "More coming", detail: "You may have to wait for the rest." },
  unfinished: {
    label: "Stops without a conclusion",
    detail: "The anime ends before the story does.",
  },
  unknown: {
    label: "Finished airing",
    detail: "We couldn't confirm that it reaches the end of the story.",
  },
};

export const COMMITMENTS = ["movie", "short", "weeks", "haul"] as const;
export type Commitment = (typeof COMMITMENTS)[number];

/** Room for a 13 episode season. */
const SHORT_SERIES_HOURS = 6;
/** About an hour a day. */
const COUPLE_OF_WEEKS_HOURS = 15;

export function hoursToWatch(title: AnimeTitle): number {
  return (title.episodes * title.minutesPerEpisode) / 60;
}

export function commitmentOf(title: AnimeTitle): Commitment {
  if (title.isFilm) return "movie";
  const hours = hoursToWatch(title);
  if (hours <= SHORT_SERIES_HOURS) return "short";
  return hours <= COUPLE_OF_WEEKS_HOURS ? "weeks" : "haul";
}

function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  return [hours && `${hours} hr`, rest && `${rest} min`].filter(Boolean).join(" ");
}

/** What one sitting takes, for the sticker on the case. */
export function lengthLabel(title: AnimeTitle): string {
  if (title.isFilm) return `Movie, ${formatMinutes(title.episodes * title.minutesPerEpisode)}`;
  if (title.episodes === 1) return `1 episode, ${formatMinutes(title.minutesPerEpisode)}`;
  const episodes = (title.episodesLabel ?? `${title.episodes} episodes`).split(", ")[0];
  return `${episodes}, ${formatMinutes(title.minutesPerEpisode)} each`;
}

export function formatLength(title: AnimeTitle): string {
  if (title.episodes === 1) return formatMinutes(title.minutesPerEpisode);
  const hours = hoursToWatch(title);
  const rounded = hours < 10 ? Math.round(hours * 2) / 2 : Math.round(hours);
  const total = hours < 1 ? "Under an hour" : `About ${rounded} hours`;
  return `${total}, ${formatMinutes(title.minutesPerEpisode)} each`;
}

export function formatEpisodes(title: AnimeTitle): string {
  if (title.isFilm) return "Movie";
  return title.episodesLabel ?? (title.episodes === 1 ? "1 episode" : `${title.episodes} episodes`);
}

export function formatAudio({ dubbed }: AnimeTitle): string {
  if (dubbed === null) return "Sub. No English dub listed.";
  return dubbed ? "Sub and dub" : "Sub only";
}

export function whereToStart(title: AnimeTitle): string {
  if (title.whereToStart) return title.whereToStart;
  return title.isFilm
    ? "It's a single film. Just press play."
    : "Start at episode 1.";
}
