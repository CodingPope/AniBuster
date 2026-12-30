import { z } from "zod";
import {
  AUDIO_PREFERENCES, AVOIDABLE_WARNINGS, EXPERIENCES, MAX_ENTRY_LENGTH, MAX_FAVORITES, MAX_MOODS, MAX_SEEN, MIN_FAVORITES,
} from "@/lib/card/card";
import { COMMITMENTS } from "@/lib/catalog/describe";
import { ART_NAMES, CONTENT_WARNINGS, STORY_STATUSES, THEMES, type AnimeTitle } from "@/lib/catalog/types";
import { SERVICES } from "@/lib/streaming/schema";
import { MAX_TASTE_ENTRIES, PackedVectorSchema, TasteEntrySchema } from "@/lib/taste/taste";

const EntrySchema = z.string().trim().min(1).max(MAX_ENTRY_LENGTH);
/** 1 is famous, 3 is lesser known. */
const FameSchema = z.literal([1, 2, 3]);

export const CardSchema = z.object({
  favorites: z.array(EntrySchema).min(MIN_FAVORITES).max(MAX_FAVORITES),
  experience: z.enum(EXPERIENCES),
  time: z.enum(COMMITMENTS),
  moods: z.array(z.enum(THEMES)).max(MAX_MOODS),
  seen: z.array(EntrySchema).max(MAX_SEEN),
  audio: z.enum(AUDIO_PREFERENCES),
  completeOnly: z.boolean(),
  avoid: z.array(z.enum(AVOIDABLE_WARNINGS)),
});

// ----- Step 1: titles for the wall -----

const MAX_STOCKED = 400;

export const CandidatesRequestSchema = CardSchema.extend({
  /** What they chose and turned down before. */
  taste: z.array(TasteEntrySchema).max(MAX_TASTE_ENTRIES).default([]),
  /** Titles that have already been on the wall, when it needs more. */
  stocked: z.array(z.object({ anilistId: z.int(), title: z.string().max(500) })).max(MAX_STOCKED).default([]),
});
export type CandidatesRequest = z.infer<typeof CandidatesRequestSchema>;

export interface Suggestion {
  title: string;
  year: number;
}

/** Episodes come first, so the model settles on a length before it names a title. */
export function suggestionsSchemaFor(min: number, max: number) {
  return z.strictObject({
    suggestions: z.array(z.strictObject({ episodes: z.int().min(min).max(max), title: z.string(), year: z.int() })),
  });
}

const ResolvedFavoriteSchema = z.strictObject({
  typed: z.string(),
  /** Null when it isn't a show, movie or anime anyone would know. */
  title: z.string().nullable(),
});
export const ResolvedSchema = z.strictObject({ favorites: z.array(ResolvedFavoriteSchema) });
export type ResolvedFavorite = z.infer<typeof ResolvedFavoriteSchema>;

export const DescribedSchema = z.strictObject({
  favorites: z.array(z.strictObject({ title: z.string(), themes: z.array(z.enum(THEMES)), essence: z.string() })),
});

const UnderstoodFavoriteSchema = ResolvedFavoriteSchema.extend({ themes: z.array(z.enum(THEMES)) });
export type UnderstoodFavorite = z.infer<typeof UnderstoodFavoriteSchema>;

/** Fields missing here are dropped on the way to the browser, so optional ones have to be listed too. */
export const AnimeTitleSchema: z.ZodType<AnimeTitle> = z.object({
  id: z.string(),
  anilistId: z.int(),
  title: z.string(),
  alsoKnownAs: z.array(z.string()).optional(),
  year: z.int(),
  isFilm: z.boolean(),
  episodes: z.int().positive(),
  episodesLabel: z.string().optional(),
  minutesPerEpisode: z.number().positive(),
  status: z.enum(STORY_STATUSES),
  fame: FameSchema,
  beginnerFriendly: z.boolean(),
  dubbed: z.boolean().nullable(),
  art: z.enum(ART_NAMES),
  themes: z.array(z.enum(THEMES)),
  warnings: z.array(z.enum(CONTENT_WARNINGS)),
  blurb: z.string(),
  staffLine: z.string(),
  whereToStart: z.string().optional(),
  listing: z.object({
    coverUrl: z.url(),
    streaming: z.array(z.object({ site: z.enum(SERVICES), url: z.url({ protocol: /^https$/ }) })),
    hasOtherStreaming: z.boolean(),
  }).optional(),
});

export const CandidatesSchema = z.object({
  /** Best match first. */
  ids: z.array(z.string()),
  /** Only titles that aren't in the sample catalog the browser already has. */
  newTitles: z.array(AnimeTitleSchema),
  /** How the AI read the favorites we don't already know. */
  understood: z.array(UnderstoodFavoriteSchema),
  /** For comparing stories in the browser. Empty when they couldn't be made. */
  vectors: z.object({
    titles: z.record(z.string(), PackedVectorSchema),
    favorites: z.record(z.string(), PackedVectorSchema),
  }).default({ titles: {}, favorites: {} }),
});
export type Candidates = z.infer<typeof CandidatesSchema>;

// ----- Step 2: three picks from the wall -----

export const PicksRequestSchema = z.object({
  favorites: z.array(EntrySchema).min(1).max(MAX_FAVORITES),
  experience: CardSchema.shape.experience,
  moods: CardSchema.shape.moods,
  liked: z.array(z.string().max(200)).max(20).default([]),
  disliked: z.array(z.string().max(200)).max(20).default([]),
  candidates: z
    .array(
      z.object({
        id: z.string().min(1).max(100),
        title: z.string().min(1).max(200),
        themes: z.array(z.enum(THEMES)).max(10),
        fame: FameSchema,
        summary: z.string().max(600),
        /** Favorites it has something real in common with, closest first. */
        connectsTo: z.array(EntrySchema).max(MAX_FAVORITES).default([]),
      }),
    )
    .min(3)
    .max(30)
    .refine((candidates) => new Set(candidates.map(({ id }) => id)).size === candidates.length, "Ids must be unique."),
});
export type PicksRequest = z.infer<typeof PicksRequestSchema>;

function picksSchema({ id, wildId, gemId, favorite }: Record<"id" | "wildId" | "gemId" | "favorite", z.ZodType<string>>) {
  const reason = z.string().trim().min(1);
  const pick = z.strictObject({ candidateId: id, favorite, reason });
  const wild = z.strictObject({ candidateId: wildId, favorite, reason });
  const gem = z.strictObject({ candidateId: gemId, favorite, reason });
  return z
    .strictObject({ safeBet: pick, wildCard: wild, hiddenGem: gem })
    .refine(
      (picks) => new Set(Object.values(picks).map(({ candidateId }) => candidateId)).size === 3,
      "Picks must be three different titles.",
    );
}

export const PicksSchema = picksSchema({ id: z.string(), wildId: z.string(), gemId: z.string(), favorite: z.string() });
export type Picks = z.infer<typeof PicksSchema>;

/** The least famous titles on the wall. At least three, so the other picks can't use them all up. */
function gemsIn(candidates: PicksRequest["candidates"]) {
  const lesserKnown = candidates.filter(({ fame }) => fame === 3);
  if (lesserKnown.length >= 3) return lesserKnown;
  const notFamous = candidates.filter(({ fame }) => fame >= 2);
  return notFamous.length >= 3 ? notFamous : candidates;
}

/** Titles with a real link to a favorite. A surprise that connects to nothing is only a random title. */
function connectedIn(candidates: PicksRequest["candidates"]) {
  const connected = candidates.filter(({ connectsTo }) => connectsTo.length);
  return connected.length >= 3 ? connected : candidates;
}

/** Only allows ids and favorites from the request, so the model can't make any up or call a hit a hidden gem. */
export function picksSchemaFor({ candidates, favorites }: PicksRequest) {
  const idsOf = (titles: PicksRequest["candidates"]) => z.enum(titles.map(({ id }) => id));
  return picksSchema({
    id: idsOf(candidates), wildId: idsOf(connectedIn(candidates)), gemId: idsOf(gemsIn(candidates)), favorite: z.enum(favorites),
  });
}
