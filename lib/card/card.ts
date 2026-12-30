import { z } from "zod";
import { THEMES, type ContentWarning, type Theme } from "@/lib/catalog/types";
import { COMMITMENTS, type Commitment } from "@/lib/catalog/describe";

export const EXPERIENCES = ["never", "few", "loads"] as const;
export type Experience = (typeof EXPERIENCES)[number];
export const AUDIO_PREFERENCES = ["any", "dub"] as const;
export type AudioPreference = (typeof AUDIO_PREFERENCES)[number];

export interface MembershipCard {
  favorites: readonly string[];
  experience: Experience;
  time: Commitment;
  moods: readonly Theme[];
  seen: readonly string[];
  audio: AudioPreference;
  completeOnly: boolean;
  avoid: readonly ContentWarning[];
}

export const MIN_FAVORITES = 3;
export const MAX_FAVORITES = 5;
export const MAX_MOODS = 2;
export const MAX_SEEN = 200;
export const MAX_ENTRY_LENGTH = 80;

export const MOODS = [
  "Dark", "Psychological", "Crime", "Mystery", "Funny",
  "Feel-good", "Romance", "Action", "Sci-fi", "Fantasy",
] as const satisfies readonly Theme[];

export const AVOIDABLE_WARNINGS = [
  "Gore", "Sexual content", "Self-harm or suicide", "Violence toward children",
] as const satisfies readonly ContentWarning[];

export const EMPTY_CARD: MembershipCard = {
  favorites: [],
  experience: "never",
  time: "weeks",
  moods: [],
  seen: [],
  audio: "any",
  completeOnly: false,
  avoid: [],
};

/** An entry the way the card stores it. */
export function toEntry(value: string): string {
  return value.trim().slice(0, MAX_ENTRY_LENGTH);
}

/** Adds a typed or chosen entry. Returns the same list if it is blank, a repeat or full. */
export function addEntry(
  list: readonly string[],
  value: string,
  max: number,
): readonly string[] {
  const entry = toEntry(value);
  const isRepeat = list.some((item) => item.toLowerCase() === entry.toLowerCase());
  return !entry || isRepeat || list.length >= max ? list : [...list, entry];
}

/** Drops anything that isn't valid, instead of rejecting the whole list. */
function listOf<Item>(item: z.ZodType<Item>, max: number) {
  return z.array(z.unknown()).catch([]).transform((values) =>
    values.flatMap((value) => {
      const parsed = item.safeParse(value);
      return parsed.success ? [parsed.data] : [];
    }).slice(0, max));
}

function entriesOf(max: number) {
  return listOf(z.string(), Infinity).transform((names) =>
    names.reduce<readonly string[]>((list, name) => addEntry(list, name, max), []));
}

const SavedCardSchema: z.ZodType<MembershipCard> = z.object({
  favorites: entriesOf(MAX_FAVORITES),
  experience: z.enum(EXPERIENCES).catch(EMPTY_CARD.experience),
  // Cards saved before movies had their own choice say "night".
  time: z.preprocess((time) => (time === "night" ? "movie" : time), z.enum(COMMITMENTS)).catch(EMPTY_CARD.time),
  moods: listOf(z.enum(THEMES), MAX_MOODS),
  seen: entriesOf(MAX_SEEN),
  audio: z.enum(AUDIO_PREFERENCES).catch(EMPTY_CARD.audio),
  completeOnly: z.boolean().catch(EMPTY_CARD.completeOnly),
  avoid: listOf(z.enum(AVOIDABLE_WARNINGS), AVOIDABLE_WARNINGS.length),
});

/** Reads a saved card. Anything missing or malformed falls back to the default. */
export function parseCard(json: string | null): MembershipCard {
  try {
    return SavedCardSchema.parse(JSON.parse(json ?? "null"));
  } catch {
    return EMPTY_CARD;
  }
}
