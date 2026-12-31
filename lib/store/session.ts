import type { MembershipCard } from "@/lib/card/card";
import { getTitle } from "@/lib/catalog";
import { buildPool, canOffer, PICK_ROLES, type PickRole, type StaffNote } from "@/lib/matching/matching";
import { EMPTY_TASTE, type Taste } from "@/lib/taste/taste";

/** Everything on the wall and the picks shelf. All functions here are pure. */

export type WallCell =
  | { kind: "fresh" }
  | { kind: "filler" }
  | { kind: "title"; face: "blank" }
  | { kind: "title"; face: "cover"; titleId: string; flip: boolean }
  /** Pulled down to the picks shelf, so the wall shows a gap. */
  | { kind: "title"; face: "out"; titleId: string }
  | { kind: "title"; face: "spine"; titleId: string | null; flip: boolean };

export interface Pick {
  titleId: string;
  role: PickRole | "Your pull";
  chosenBy: "ai" | "matching" | "you";
  /** True while the case is still flying to the shelf. */
  inFlight: boolean;
}

export type PickSlots = readonly [Pick | null, Pick | null, Pick | null];
export const SLOTS = [0, 1, 2] as const;
export type SlotIndex = (typeof SLOTS)[number];
/** One or more places on the shelf. */
export type SlotSelection = readonly [SlotIndex, ...SlotIndex[]];

export interface StoreSession {
  phase: "stocking" | "ready" | "empty";
  cells: readonly WallCell[];
  /** Titles that fit the card but aren't on the wall yet, best first. */
  pool: readonly string[];
  /** Every title that has been on the wall. The receipt reveals the count. */
  stocked: readonly string[];
  picks: PickSlots;
  lockedId: string | null;
  /** Where the wall's titles came from. Samples also fill any gaps the AI leaves. */
  stockedBy: "ai" | "samples";
  /** Favorites that aren't a title anyone knows, so no reason should mention them. */
  unrecognized: readonly string[];
  /** The AI's reasons, by title id. Other titles get a note from theme matching. */
  notes: Readonly<Partial<Record<string, StaffNote>>>;
}

export const MIN_TITLES = PICK_ROLES.length;

const WALL_LAYOUT = {
  wide: { size: 21, fillers: [9, 18] },
  narrow: { size: 16, fillers: [6, 11, 13] },
};

function emptyWall(isWide: boolean): WallCell[] {
  const { size, fillers } = isWide ? WALL_LAYOUT.wide : WALL_LAYOUT.narrow;
  return Array.from({ length: size }, (_, index): WallCell => {
    if (index === 0) return { kind: "fresh" };
    return fillers.includes(index) ? { kind: "filler" } : { kind: "title", face: "blank" };
  });
}

export function createSession(
  card: MembershipCard,
  isWide: boolean,
  pool: readonly string[] = buildPool(card),
): StoreSession {
  return {
    phase: "stocking",
    cells: emptyWall(isWide),
    pool,
    stocked: [],
    picks: [null, null, null],
    lockedId: null,
    stockedBy: "samples",
    unrecognized: [],
    notes: {},
  };
}

export function titleCellIndexes(session: StoreSession): number[] {
  return session.cells.flatMap((cell, index) => (cell.kind === "title" ? [index] : []));
}

export function coversOnWall(session: StoreSession): Array<{ index: number; titleId: string }> {
  return session.cells.flatMap((cell, index) =>
    cell.kind === "title" && cell.face === "cover" ? [{ index, titleId: cell.titleId }] : [],
  );
}

export function spineIndexes(session: StoreSession): number[] {
  return session.cells.flatMap((cell, index) =>
    cell.kind === "title" && cell.face === "spine" ? [index] : [],
  );
}

/** The next pick in a direction. It goes around, and skips spots that nothing was left for. */
export function neighborSlot(picks: StoreSession["picks"], from: SlotIndex, direction: 1 | -1): SlotIndex {
  const filled = SLOTS.filter((slot) => picks[slot]);
  const at = filled.indexOf(from);
  return filled[(at + direction + filled.length) % filled.length] ?? from;
}

/** The wall is running low, so the restock button should ask for attention. */
export function isWallLow(session: StoreSession): boolean {
  return session.phase === "ready" && coversOnWall(session).length <= titleCellIndexes(session).length / 3;
}

export function setCell(session: StoreSession, index: number, cell: WallCell): StoreSession {
  return { ...session, cells: session.cells.map((old, i) => (i === index ? cell : old)) };
}

export function setPick(session: StoreSession, slot: SlotIndex, pick: Pick | null): StoreSession {
  const picks: [Pick | null, Pick | null, Pick | null] = [...session.picks];
  picks[slot] = pick;
  return { ...session, picks };
}

function addStocked(stocked: readonly string[], ids: readonly string[]): readonly string[] {
  return [...new Set([...stocked, ...ids])];
}

/** Puts the next title from the pool on the wall. With nothing left, the spot stays spine-out. */
export function stockCell(session: StoreSession, index: number, flip: boolean): StoreSession {
  const [titleId, ...pool] = session.pool;
  if (!titleId) {
    const cell = session.cells[index];
    return cell.kind === "title" && cell.face === "spine"
      ? session
      : setCell(session, index, { kind: "title", face: "spine", titleId: null, flip: false });
  }
  return {
    ...setCell(session, index, { kind: "title", face: "cover", titleId, flip }),
    pool,
    stocked: addStocked(session.stocked, [titleId]),
  };
}

export function turnSpineOut(session: StoreSession, index: number, titleId: string | null): StoreSession {
  return setCell(session, index, { kind: "title", face: "spine", titleId, flip: true });
}

/** Moves a case from the wall to a shelf slot, leaving a gap behind. */
export function pullToShelf(session: StoreSession, slot: SlotIndex, pick: Pick): StoreSession {
  const source = coversOnWall(session).find(({ titleId }) => titleId === pick.titleId);
  const next = source
    ? setCell(session, source.index, { kind: "title", face: "out", titleId: pick.titleId })
    : session;
  return setPick(next, slot, pick);
}

/** The gap a pick left behind, or any spine-out spot if the wall was rebuilt since. */
export function findReturnCell(session: StoreSession, titleId: string): number | undefined {
  const gap = session.cells.findIndex(
    (cell) => cell.kind === "title" && cell.face === "out" && cell.titleId === titleId,
  );
  return gap >= 0 ? gap : spineIndexes(session)[0];
}

/** Lays the same titles out again when the wall switches between phone and desktop. */
export function relayout(session: StoreSession, isWide: boolean): StoreSession {
  const pulled = session.picks.flatMap((pick) => (pick ? [pick.titleId] : []));
  const shown = [...pulled, ...coversOnWall(session).map(({ titleId }) => titleId)];
  const queue = [...shown, ...session.pool];
  const placed: string[] = [];

  const cells = emptyWall(isWide).map((cell): WallCell => {
    if (cell.kind !== "title") return cell;
    const titleId = queue.shift();
    if (!titleId) return { kind: "title", face: "spine", titleId: null, flip: false };
    placed.push(titleId);
    return pulled.includes(titleId)
      ? { kind: "title", face: "out", titleId }
      : { kind: "title", face: "cover", titleId, flip: false };
  });

  return { ...session, cells, pool: queue, stocked: addStocked(session.stocked, placed) };
}

/** Adds titles that haven't been on the wall yet to the end of the pool. */
export function addToPool(session: StoreSession, ids: readonly string[]): StoreSession {
  const pool = [...new Set([...session.pool, ...ids])].filter((id) => !session.stocked.includes(id));
  return { ...session, pool };
}

/** Brings the wall in line with a card or taste that changed. The picks stay, because someone may still want them. */
export function applyCard(session: StoreSession, card: MembershipCard, taste: Taste = EMPTY_TASTE): StoreSession {
  const fits = (id: string) => canOffer(getTitle(id), card, taste);
  const pool = [...new Set([...session.pool, ...buildPool(card, taste)])]
    .filter((id) => fits(id) && !session.stocked.includes(id));
  return coversOnWall(session)
    .filter(({ titleId }) => !fits(titleId))
    .reduce<StoreSession>((next, { index }) => stockCell(next, index, false), { ...session, pool });
}
