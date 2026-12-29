import { toEntry, type MembershipCard } from "@/lib/card/card";
import { findFavorite, getTitle, TITLES, type AnimeTitle, type Theme } from "@/lib/catalog";
import { hoursToWatch } from "@/lib/catalog/describe";
import { hash } from "@/lib/hash";
import { nameKey } from "@/lib/names";

/** Simple theme matching. It fills swaps, and stands in for the AI when that can't be reached. */

export const PICK_ROLES = ["Safe bet", "Wild card", "Hidden gem"] as const;
export type PickRole = (typeof PICK_ROLES)[number];

type TasteProfile = ReadonlyMap<Theme, number>;

/** Counts how often each theme shows up across the card's favorites. */
function tasteProfile(card: MembershipCard): TasteProfile {
  const counts = new Map<Theme, number>();
  for (const name of card.favorites) {
    for (const theme of findFavorite(name)?.themes ?? []) {
      counts.set(theme, (counts.get(theme) ?? 0) + 1);
    }
  }
  return counts;
}

export function fitsCard(title: AnimeTitle, card: MembershipCard): boolean {
  const hours = hoursToWatch(title);
  if (card.time === "night" && hours > 5) return false;
  if (card.time === "weeks" && (hours > 26 || hours < 3)) return false;
  if (card.time === "haul" && hours < 9.5) return false;
  if (card.completeOnly && title.status !== "complete") return false;
  if (card.audio === "dub" && !title.dubbed) return false;
  if (title.warnings.some((warning) => card.avoid.includes(warning))) return false;

  const known = new Set([...card.favorites, ...card.seen].map(nameKey));
  return ![title.title, ...(title.alsoKnownAs ?? [])].some((name) => known.has(nameKey(toEntry(name))));
}

function scoreTitle(title: AnimeTitle, card: MembershipCard, taste: TasteProfile): number {
  let score = 0;
  title.themes.forEach((theme, index) => {
    score += (taste.get(theme) ?? 0) * (index < 2 ? 1.3 : 1);
    if (card.moods.includes(theme)) score += 3;
  });
  if (card.experience === "never") score += title.beginnerFriendly ? 2.5 : -3;
  if (card.experience === "loads") score += (title.fame - 1) * 1.6;
  return score + (hash(title.id) % 10) / 20; // breaks ties the same way every time
}

/** Every title that fits the card, best match first, ready to stock the wall. */
export function buildPool(card: MembershipCard): string[] {
  const taste = tasteProfile(card);
  const ranked = TITLES.filter((title) => fitsCard(title, card))
    .map((title) => ({ title, score: scoreTitle(title, card, taste) }))
    .sort((a, b) => b.score - a.score)
    .map(({ title }) => title);

  // Move a few lesser known titles up so they reach the first wall.
  const gems = ranked.filter((title) => title.fame === 3).slice(0, 4);
  const best = ranked.slice(0, 8);
  const rest = ranked.slice(8).filter((title) => !gems.includes(title));
  return [...best, ...gems.filter((gem) => !best.includes(gem)), ...rest].map(({ id }) => id);
}

function scoreForRole(title: AnimeTitle, role: PickRole, card: MembershipCard, taste: TasteProfile): number {
  const score = scoreTitle(title, card, taste);
  switch (role) {
    case "Safe bet":
      return score + (card.experience === "loads" ? 0 : (3 - title.fame) * 1.5) + (title.beginnerFriendly ? 1.5 : 0);
    case "Hidden gem":
      return score + { 1: 0, 2: 6, 3: 20 }[title.fame];
    case "Wild card": {
      // Rewards one theme they already like and several they haven't tried.
      const known = title.themes.filter((theme) => taste.has(theme)).length;
      return (known ? 4 : 0) + (title.themes.length - known) * 2.2 + score * 0.25;
    }
    default: {
      const _exhaustive: never = role;
      return _exhaustive;
    }
  }
}

export function chooseForRole(role: PickRole, ids: readonly string[], card: MembershipCard): string | undefined {
  const taste = tasteProfile(card);
  let best: { id: string; score: number } | undefined;
  for (const id of ids) {
    const score = scoreForRole(getTitle(id), role, card, taste);
    if (!best || score > best.score) best = { id, score };
  }
  return best?.id;
}

/** Fills all three roles from the wall, in shelf order. The gem chooses first because it has the fewest options. */
export function choosePicks(ids: readonly string[], card: MembershipCard): Array<string | undefined> {
  const chosen = new Map<PickRole, string | undefined>();
  let remaining = [...ids];
  for (const role of ["Hidden gem", "Safe bet", "Wild card"] as const) {
    const id = chooseForRole(role, remaining, card);
    chosen.set(role, id);
    remaining = remaining.filter((other) => other !== id);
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
  let closest: ReturnType<typeof findFavorite>;
  let mostShared = 0;
  for (const name of card.favorites) {
    const favorite = findFavorite(name);
    if (!favorite) continue;
    const shared = title.themes.filter((theme) => favorite.themes.includes(theme)).length;
    const winsTie = shared > 0 && shared === mostShared && hash(name + title.id) % 2 === 1;
    if (shared > mostShared || winsTie) {
      closest = favorite;
      mostShared = shared;
    }
  }

  if (closest) return { heading: `Because you liked ${closest.title}`, body: title.staffLine };
  return {
    heading: card.favorites[0] ? `You mentioned ${card.favorites[0]}` : "Why this one",
    body: `Nothing on your card is a close match. I picked it because ${continueSentence(title.staffLine)}`,
  };
}
