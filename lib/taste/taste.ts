import { z } from "zod";
import { THEMES, type AnimeTitle, type Theme } from "@/lib/catalog/types";
import { PACKED_LENGTH, titleEmbedding, unpack, type PackedVector, type Vector } from "./vectors";

/** What someone's choices in the store say about their taste. Kept between visits, separate from the card they filled in. */

/**
 * "watching" and "pulled" are choices they made. "nope" is a clear no. "dark" is only about how dark a
 * title was. "swapped" gave no reason, so it says very little.
 */
export const VERDICTS = ["watching", "pulled", "swapped", "dark", "nope"] as const;
export type Verdict = (typeof VERDICTS)[number];

export interface TasteEntry {
  anilistId: number;
  title: string;
  themes: readonly Theme[];
  verdict: Verdict;
  vector?: PackedVector;
}
/** Newest last, with one entry for each title. */
export type Taste = readonly TasteEntry[];

export const EMPTY_TASTE: Taste = [];
export const MAX_TASTE_ENTRIES = 80;
/** Swaps without a reason are frequent and weak, so they can't push out the choices that matter. */
const MAX_SWAPPED = 20;

export const PackedVectorSchema = z.string().length(PACKED_LENGTH).regex(/^[\w+/]+={0,2}$/);

export const TasteEntrySchema: z.ZodType<TasteEntry> = z.object({
  anilistId: z.int().positive(),
  title: z.string().min(1).max(500),
  themes: z.array(z.enum(THEMES)).max(10),
  verdict: z.enum(VERDICTS),
  vector: PackedVectorSchema.optional(),
});

/** Reads saved taste. A damaged entry is dropped without losing the rest. */
export function parseTaste(json: string | null): Taste {
  try {
    const entries = z.array(z.unknown()).parse(JSON.parse(json ?? "[]"));
    return trim(entries.flatMap((entry) => TasteEntrySchema.safeParse(entry).data ?? []));
  } catch {
    return EMPTY_TASTE;
  }
}

function trim(taste: Taste): Taste {
  const swapped = taste.filter(({ verdict }) => verdict === "swapped").slice(-MAX_SWAPPED);
  return taste.filter((entry) => entry.verdict !== "swapped" || swapped.includes(entry)).slice(-MAX_TASTE_ENTRIES);
}

/** Remembers a choice. A title's latest verdict replaces its earlier one. */
export function remember(taste: Taste, { id, anilistId, title, themes }: AnimeTitle, verdict: Verdict): Taste {
  const vector = titleEmbedding(id)?.packed;
  const entry: TasteEntry = { anilistId, title, themes, verdict, ...(vector && { vector }) };
  return trim([...forget(taste, anilistId), entry]);
}

export function forget(taste: Taste, anilistId: number): Taste {
  return taste.filter((entry) => entry.anilistId !== anilistId);
}

/** Titles that shouldn't be offered again: ones they said no to, and ones they already chose to watch. */
export function isSettled({ anilistId }: Pick<AnimeTitle, "anilistId">, taste: Taste): boolean {
  return taste.some((entry) => entry.anilistId === anilistId && (entry.verdict === "nope" || entry.verdict === "watching"));
}

const THEME_WEIGHTS: Record<Verdict, number> = { watching: 1, pulled: 0.75, swapped: -0.25, dark: -1.5, nope: -0.75 };
const MAX_LEANING = 2.5;
const DARK_THEMES: readonly Theme[] = ["Dark", "Horror"];

/** How far their choices lean toward or away from each theme. Limited, so the card's favorites still lead. */
export function themeLeanings(taste: Taste): ReadonlyMap<Theme, number> {
  const leanings = new Map<Theme, number>();
  for (const { themes, verdict } of taste) {
    for (const theme of themes) {
      if (verdict === "dark" && !DARK_THEMES.includes(theme)) continue;
      const leaning = (leanings.get(theme) ?? 0) + THEME_WEIGHTS[verdict];
      leanings.set(theme, Math.max(-MAX_LEANING, Math.min(MAX_LEANING, leaning)));
    }
  }
  return leanings;
}

const unpacked = new WeakMap<TasteEntry, Vector>();

function vectorsOf(taste: Taste, verdicts: readonly Verdict[]): Vector[] {
  return taste.flatMap((entry) => {
    if (!entry.vector || !verdicts.includes(entry.verdict)) return [];
    const vector = unpacked.get(entry) ?? unpack(entry.vector);
    unpacked.set(entry, vector);
    return [vector];
  });
}

export const likedVectors = (taste: Taste) => vectorsOf(taste, ["watching", "pulled"]);
export const dislikedVectors = (taste: Taste) => vectorsOf(taste, ["nope"]);

const MAX_NAMED = 12;

/** The latest choices by name, for the AI. Swaps without a reason are left out, because they'd read as dislikes. */
export function namedChoices(taste: Taste) {
  const named = (...verdicts: Verdict[]) =>
    taste.filter(({ verdict }) => verdicts.includes(verdict)).map(({ title }) => title).slice(-MAX_NAMED);
  return { liked: named("watching", "pulled"), disliked: named("nope"), tooDark: named("dark") };
}
