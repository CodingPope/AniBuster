import { THEMES, type ContentWarning, type Theme } from "@/lib/catalog/types";
import type { Commitment } from "@/lib/catalog/describe";

export type Experience = "never" | "few" | "loads";
export type AudioPreference = "any" | "dub";

export interface MembershipCard {
  favorites: readonly string[];
  experience: Experience;
  time: Commitment;
  moods: readonly Theme[];
  seen: readonly string[];
  audio: AudioPreference;
  completeOnly: boolean;
  avoid: readonly ContentWarning[];
  /** Saved for later. It does not affect matching in the demo. */
  country: string;
}

export const MIN_FAVORITES = 3;
export const MAX_FAVORITES = 5;
export const MAX_MOODS = 2;
export const MAX_SEEN = 60;
const MAX_ENTRY_LENGTH = 80;

export const MOODS = [
  "Dark", "Psychological", "Crime", "Mystery", "Funny",
  "Feel-good", "Romance", "Action", "Sci-fi", "Fantasy",
] as const satisfies readonly Theme[];

export const AVOIDABLE_WARNINGS = [
  "Gore", "Sexual content", "Self-harm or suicide", "Violence toward children",
] as const satisfies readonly ContentWarning[];

export const COUNTRIES = [
  "United States", "Canada", "United Kingdom", "Australia", "Somewhere else",
] as const;

export const EMPTY_CARD: MembershipCard = {
  favorites: [],
  experience: "never",
  time: "weeks",
  moods: [],
  seen: [],
  audio: "any",
  completeOnly: false,
  avoid: [],
  country: COUNTRIES[0],
};

/** Adds a typed or chosen entry. Returns the same list if it is blank, a repeat or full. */
export function addEntry(
  list: readonly string[],
  value: string,
  max: number,
): readonly string[] {
  const entry = value.trim().slice(0, MAX_ENTRY_LENGTH);
  const isRepeat = list.some((item) => item.toLowerCase() === entry.toLowerCase());
  return !entry || isRepeat || list.length >= max ? list : [...list, entry];
}

function oneOf<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function onlyAllowed<T>(value: unknown, allowed: readonly T[], max: number): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is T => allowed.includes(item)).slice(0, max);
}

function entries(value: unknown, max: number): readonly string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .reduce<readonly string[]>((list, item) => addEntry(list, item, max), []);
}

/** Reads a saved card. Anything missing or malformed falls back to the default. */
export function parseCard(json: string | null): MembershipCard {
  let saved: unknown;
  try {
    saved = JSON.parse(json ?? "null");
  } catch {
    return EMPTY_CARD;
  }
  if (typeof saved !== "object" || saved === null) return EMPTY_CARD;

  const card = saved as Record<keyof MembershipCard, unknown>;
  return {
    favorites: entries(card.favorites, MAX_FAVORITES),
    experience: oneOf(card.experience, ["never", "few", "loads"], EMPTY_CARD.experience),
    time: oneOf(card.time, ["night", "weeks", "haul"], EMPTY_CARD.time),
    moods: onlyAllowed(card.moods, THEMES, MAX_MOODS),
    seen: entries(card.seen, MAX_SEEN),
    audio: oneOf(card.audio, ["any", "dub"], EMPTY_CARD.audio),
    completeOnly: card.completeOnly === true,
    avoid: onlyAllowed(card.avoid, AVOIDABLE_WARNINGS, AVOIDABLE_WARNINGS.length),
    country: oneOf(card.country, COUNTRIES, COUNTRIES[0]),
  };
}
