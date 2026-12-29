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

export const COMMITMENTS = ["night", "weeks", "haul"] as const;
export type Commitment = (typeof COMMITMENTS)[number];

const COMMITMENT_LABEL: Record<Commitment, string> = {
  night: "One night",
  weeks: "A couple of weeks",
  haul: "Long haul",
};

export function hoursToWatch(title: AnimeTitle): number {
  return (title.episodes * title.minutesPerEpisode) / 60;
}

export function commitmentOf(title: AnimeTitle): Commitment {
  const hours = hoursToWatch(title);
  if (hours <= 5) return "night";
  return hours <= 26 ? "weeks" : "haul";
}

export function commitmentLabel(title: AnimeTitle): string {
  return COMMITMENT_LABEL[commitmentOf(title)];
}

export function formatHours(title: AnimeTitle): string {
  const hours = hoursToWatch(title);
  if (hours < 1) return "Under an hour";
  const rounded = hours < 10 ? Math.round(hours * 2) / 2 : Math.round(hours);
  return `About ${rounded} hours`;
}

export function formatEpisodes(title: AnimeTitle): string {
  if (title.isFilm) return "Film";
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
