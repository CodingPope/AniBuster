import { toEntry, type MembershipCard } from "@/lib/card/card";
import { findFavorite, getTitle, TITLES, type AnimeTitle, type Theme } from "@/lib/catalog";
import { commitmentOf } from "@/lib/catalog/describe";
import { hash } from "@/lib/hash";
import { nameKey } from "@/lib/names";
import { dislikedVectors, EMPTY_TASTE, isSettled, likedVectors, themeLeanings, type Taste } from "@/lib/taste/taste";
import { closest, favoriteVector, similarity, storyMatch, titleEmbedding, type Vector } from "@/lib/taste/vectors";

/**
 * Matches titles to a card by theme, by how alike the stories are, and by what someone chose before.
 * It fills swaps, and stands in for the AI when that can't be reached. Then only themes are left to compare.
 */

export const PICK_ROLES = ["Safe bet", "Wild card", "Hidden gem"] as const;
export type PickRole = (typeof PICK_ROLES)[number];

// Similarities measured on the sample titles: unrelated stories land around 0, the closest 10% of pairs
// above 0.19, and the closest 2% above 0.34.
const CONNECTED = 0.2;
const VERY_ALIKE = 0.4;

/** What a similarity is worth next to theme points. A favorite's most defining theme is worth 1.3. */
const STORY_WEIGHT = 12;
const LEARNED_WEIGHT = 5;
const SAMENESS_PENALTY = 6;

interface TasteProfile {
  card: MembershipCard;
  /** How often each theme shows up across the card's favorites. */
  favoriteThemes: ReadonlyMap<Theme, number>;
  /** How far their choices in the store lean toward or away from each theme. */
  leanings: ReadonlyMap<Theme, number>;
  favorites: readonly Vector[];
  liked: readonly Vector[];
  disliked: readonly Vector[];
}

function tasteProfile(card: MembershipCard, taste: Taste): TasteProfile {
  const favoriteThemes = new Map<Theme, number>();
  for (const name of card.favorites) {
    for (const theme of findFavorite(name)?.themes ?? []) {
      favoriteThemes.set(theme, (favoriteThemes.get(theme) ?? 0) + 1);
    }
  }
  return {
    card,
    favoriteThemes,
    leanings: themeLeanings(taste),
    favorites: card.favorites.flatMap((name) => favoriteVector(name) ?? []),
    liked: likedVectors(taste),
    disliked: dislikedVectors(taste),
  };
}

export function fitsCard(title: AnimeTitle, card: MembershipCard): boolean {
  if (commitmentOf(title) !== card.time) return false;
  if (card.completeOnly && title.status !== "complete") return false;
  if (card.audio === "dub" && !title.dubbed) return false;
  if (title.warnings.some((warning) => card.avoid.includes(warning))) return false;

  const known = new Set([...card.favorites, ...card.seen].map(nameKey));
  return ![title.title, ...(title.alsoKnownAs ?? [])].some((name) => known.has(nameKey(toEntry(name))));
}

/** Fits the card, and isn't something they already said no to or chose to watch. */
export function canOffer(title: AnimeTitle, card: MembershipCard, taste: Taste): boolean {
  return fitsCard(title, card) && !isSettled(title, taste);
}

/** Zero without an embedding, which is also what an average title gets. */
function storyScore(title: AnimeTitle, { favorites, liked, disliked }: TasteProfile): number {
  const vector = titleEmbedding(title.id)?.vector;
  if (!vector) return 0;
  return storyMatch(vector, favorites) * STORY_WEIGHT + (closest(vector, liked) - closest(vector, disliked)) * LEARNED_WEIGHT;
}

function scoreTitle(title: AnimeTitle, profile: TasteProfile): number {
  const { card, favoriteThemes, leanings } = profile;
  let score = storyScore(title, profile);
  title.themes.forEach((theme, index) => {
    score += ((favoriteThemes.get(theme) ?? 0) + (leanings.get(theme) ?? 0)) * (index < 2 ? 1.3 : 1);
    if (card.moods.includes(theme)) score += 3;
  });
  if (card.experience === "never") score += title.beginnerFriendly ? 2.5 : -3;
  if (card.experience === "loads") score += (title.fame - 1) * 1.6;
  return score + (hash(title.id) % 10) / 20; // breaks ties the same way every time
}

/** Every sample title that can be offered, best match first, ready to stock the wall. */
export function buildPool(card: MembershipCard, taste: Taste = EMPTY_TASTE): string[] {
  const profile = tasteProfile(card, taste);
  const ranked = TITLES.filter((title) => canOffer(title, card, taste))
    .map((title) => ({ title, score: scoreTitle(title, profile) }))
    .sort((a, b) => b.score - a.score)
    .map(({ title }) => title);

  // Move a few lesser known titles up so they reach the first wall.
  const gems = ranked.filter((title) => title.fame === 3).slice(0, 4);
  const best = ranked.slice(0, 8);
  const rest = ranked.slice(8).filter((title) => !gems.includes(title));
  return [...best, ...gems.filter((gem) => !best.includes(gem)), ...rest].map(({ id }) => id);
}

/**
 * Where to look up titles and favorites. The browser keeps one visitor's in shared maps, which is the default.
 * A server answers many visitors at once, so it has to pass its own or they would mix.
 */
export interface Knowledge {
  favorite: typeof findFavorite;
  favoriteVector: (name: string) => Vector | undefined;
  titleVector: (id: string) => Vector | undefined;
}
const REGISTERED: Knowledge = { favorite: findFavorite, favoriteVector, titleVector: (id) => titleEmbedding(id)?.vector };

interface Connection {
  favorite: string;
  sharedThemes: number;
  /** Undefined when either one has no embedding. */
  similarity?: number;
}

function connectionsOf(title: AnimeTitle, card: MembershipCard, knowledge = REGISTERED): Connection[] {
  const vector = knowledge.titleVector(title.id);
  return card.favorites.map((name) => {
    const favorite = knowledge.favorite(name);
    const other = knowledge.favoriteVector(name);
    return {
      favorite: favorite?.title ?? name,
      sharedThemes: title.themes.filter((theme) => favorite?.themes.includes(theme)).length,
      similarity: vector && other && similarity(vector, other),
    };
  });
}

/** One shared theme can be a coincidence, so it only counts when the stories can't be compared. */
function isConnected({ sharedThemes, similarity }: Connection): boolean {
  if (similarity === undefined) return sharedThemes >= 1;
  return similarity >= CONNECTED || (sharedThemes >= 2 && similarity > 0);
}

const strengthOf = ({ sharedThemes, similarity = 0 }: Connection) => sharedThemes + similarity * STORY_WEIGHT;

/** The favorites a title has something real in common with, closest first. */
export function connectedFavorites(title: AnimeTitle, card: MembershipCard, knowledge?: Knowledge): string[] {
  return connectionsOf(title, card, knowledge)
    .filter(isConnected)
    .sort((a, b) => strengthOf(b) - strengthOf(a))
    .map(({ favorite }) => favorite);
}

/** From 0 for nothing in common to 1 for nearly the same thing. */
export function sameness(a: AnimeTitle, b: AnimeTitle): number {
  const [first, second] = [titleEmbedding(a.id)?.vector, titleEmbedding(b.id)?.vector];
  if (first && second) return Math.max(0, Math.min(1, similarity(first, second) / VERY_ALIKE));
  const shared = a.themes.filter((theme) => b.themes.includes(theme)).length;
  return shared / new Set([...a.themes, ...b.themes]).size;
}

function scoreForRole(title: AnimeTitle, role: PickRole, profile: TasteProfile): number {
  const { card, favoriteThemes, leanings } = profile;
  const score = scoreTitle(title, profile);
  switch (role) {
    case "Safe bet":
      return score + (card.experience === "loads" ? 0 : (3 - title.fame) * 1.5) + (title.beginnerFriendly ? 1.5 : 0);
    case "Hidden gem":
      return score + { 1: 0, 2: 6, 3: 20 }[title.fame];
    case "Wild card": {
      // Rewards themes they haven't tried, but not ones they keep turning down.
      const untried = title.themes.filter((theme) => !favoriteThemes.has(theme) && (leanings.get(theme) ?? 0) >= 0).length;
      return untried * 2.2 + score * 0.4;
    }
    default: {
      const _exhaustive: never = role;
      return _exhaustive;
    }
  }
}

export interface ChoiceContext {
  card: MembershipCard;
  taste?: Taste;
  /** Titles already on the shelf, so the three don't end up alike. */
  others?: readonly string[];
}

export function chooseForRole(role: PickRole, ids: readonly string[], { card, taste = EMPTY_TASTE, others = [] }: ChoiceContext): string | undefined {
  const profile = tasteProfile(card, taste);
  const shelf = others.map(getTitle);
  const titles = ids.map(getTitle);
  // A wild card still needs a link to something they love. Without one on the wall, the best match is the honest choice.
  const connected = role === "Wild card" ? titles.filter((title) => connectedFavorites(title, card).length) : titles;
  const isWild = role === "Wild card" && connected.length > 0;

  let best: { id: string; score: number } | undefined;
  for (const title of connected.length ? connected : titles) {
    const base = role === "Wild card" && !isWild ? scoreTitle(title, profile) : scoreForRole(title, role, profile);
    const score = base - Math.max(0, ...shelf.map((other) => sameness(title, other))) * SAMENESS_PENALTY;
    if (!best || score > best.score) best = { id: title.id, score };
  }
  return best?.id;
}

/** Fills all three roles from the wall, in shelf order. The gem chooses first because it has the fewest options. */
export function choosePicks(ids: readonly string[], card: MembershipCard, taste: Taste = EMPTY_TASTE): Array<string | undefined> {
  const chosen = new Map<PickRole, string | undefined>();
  for (const role of ["Hidden gem", "Safe bet", "Wild card"] as const) {
    const others = [...chosen.values()].flatMap((id) => id ?? []);
    chosen.set(role, chooseForRole(role, ids.filter((id) => !others.includes(id)), { card, taste, others }));
  }
  return PICK_ROLES.map((role) => chosen.get(role));
}

export interface StaffNote {
  heading: string;
  body: string;
}

const SENTENCE_OPENERS = /^(It|Its|The|A|One|Two|Three|Every|Each|People|Someone|Nobody|You|She|He)\b/;

function continueSentence(line: string): string {
  return SENTENCE_OPENERS.test(line) ? line[0].toLowerCase() + line.slice(1) : line;
}

/** Explains a pick through the favorite it has the most in common with. */
export function staffNote(title: AnimeTitle, card: MembershipCard): StaffNote {
  const connections = connectionsOf(title, card).filter(isConnected);
  if (connections.length) {
    const strongest = Math.max(...connections.map(strengthOf));
    const tied = connections.filter((connection) => strengthOf(connection) === strongest);
    const { favorite } = tied[hash(title.id) % tied.length];
    return { heading: `Because you liked ${favorite}`, body: title.staffLine };
  }
  return {
    heading: card.favorites[0] ? `You mentioned ${card.favorites[0]}` : "Why this one",
    body: `Nothing on your card is a close match. I picked it because ${continueSentence(title.staffLine)}`,
  };
}
