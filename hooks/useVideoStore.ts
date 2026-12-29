import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { addEntry, MAX_SEEN } from "@/lib/card/card";
import { cardStorage } from "@/lib/card/cardStorage";
import { getTitle } from "@/lib/catalog";
import { chooseForRole, choosePicks, PICK_ROLES } from "@/lib/matching/matching";
import {
  coversOnWall, createSession, findReturnCell, MIN_TITLES, pullToShelf, relayout, setCell, setPick,
  SLOTS, spineIndexes, stockCell, titleCellIndexes, turnSpineOut,
  type Pick, type SlotIndex, type StoreSession,
} from "@/lib/store/session";
import { planSwap, type SwapReason } from "@/lib/store/swapReasons";
import { matchesMedia, pause, prefersReducedMotion, wait, WIDE_SCREEN } from "./media";
import { useFlight } from "./useFlight";
import { useFlow, type Step } from "./useFlow";

export interface Announcement {
  /** Changes every time, so screen readers repeat a message that hasn't changed. */
  id: number;
  text: string;
}

interface StartOptions {
  /** Skip the stocking animation and go straight to the picks. */
  quick?: boolean;
  searchMs?: number;
}

const SEARCH_MS = 2600;
const NUDGE = [
  { transform: "none" },
  { transform: "translateY(-11px) scale(1.07) rotate(-2deg)", offset: 0.4 },
  { transform: "translateY(-11px) scale(1.07) rotate(-2deg)", offset: 0.6 },
  { transform: "none" },
];

function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}

/** Scrolls only if the element isn't already comfortably in view. */
async function bringIntoView(element: HTMLElement | null): Promise<void> {
  if (!element) return;
  const { top } = element.getBoundingClientRect();
  if (top >= 0 && top < window.innerHeight * 0.45) return;
  element.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  await pause(480);
}

/**
 * Runs the store: stocking the wall, pulling picks, swapping and restocking.
 * The rules live in lib/store/session. This hook adds timing, motion and focus.
 */
export function useVideoStore() {
  const [session, setSession] = useState<StoreSession | null>(null);
  const [announcement, setAnnouncement] = useState<Announcement>({ id: 0, text: "" });
  const sessionRef = useRef<StoreSession | null>(null);
  const { run, cancel, isBusy } = useFlow();
  const { flight, flyerRef, fly } = useFlight();

  const storeRef = useRef<HTMLElement>(null);
  const wallRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const freshPullRef = useRef<HTMLButtonElement>(null);
  const cellRefs = useRef<Array<HTMLElement | null>>([]);
  const pickRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // ----- State -----

  const current = useCallback((): StoreSession => {
    if (!sessionRef.current) throw new Error("The store isn't open yet.");
    return sessionRef.current;
  }, []);

  /** Renders right away, because the animations measure the result. */
  const commit = useCallback((next: StoreSession) => {
    sessionRef.current = next;
    flushSync(() => setSession(next));
  }, []);

  const announce = useCallback((text: string) => {
    setAnnouncement(({ id }) => ({ id: id + 1, text }));
  }, []);

  const isReady = () => sessionRef.current?.phase === "ready" && !isBusy();

  // ----- Moves -----

  const cellRect = (index: number) => cellRefs.current[index]?.getBoundingClientRect();
  const pickRect = (slot: SlotIndex) => pickRefs.current[slot]?.getBoundingClientRect();

  async function flyToShelf(step: Step, slot: SlotIndex, titleId: string, role: Pick["role"] = PICK_ROLES[slot]) {
    const source = coversOnWall(current()).find((cover) => cover.titleId === titleId);
    const from = source && cellRect(source.index);
    commit(pullToShelf(current(), slot, { titleId, role, inFlight: true }));
    await step(fly(titleId, from, pickRect(slot), 640));
    commit(setPick(current(), slot, { titleId, role, inFlight: false }));
  }

  async function returnToWall(step: Step, slot: SlotIndex, face: "spine" | "cover") {
    const pick = current().picks[slot];
    if (!pick) return;
    const from = pickRect(slot);
    commit(setPick(current(), slot, null));

    const index = findReturnCell(current(), pick.titleId);
    if (index === undefined) return;
    await step(fly(pick.titleId, from, cellRect(index), 520));
    commit(setCell(current(), index, { kind: "title", face, titleId: pick.titleId, flip: true }));
  }

  async function restock(step: Step, indexes: readonly number[]) {
    for (const index of indexes) {
      if (!current().pool.length) return;
      commit(stockCell(current(), index, true));
      await step(pause(80));
    }
  }

  function settle(message: string) {
    commit({ ...current(), phase: "ready" });
    announce(message);
  }

  // ----- Opening -----

  async function stockWithAnimation(step: Step, searchMs: number) {
    announce("Stocking the wall with titles that fit your card.");
    await step(wait(500));
    for (const index of titleCellIndexes(current())) {
      const hasMore = current().pool.length > 0;
      commit(stockCell(current(), index, true));
      if (hasMore) await step(wait(prefersReducedMotion() ? 30 : 110));
    }

    announce("Narrowing it down to three.");
    const end = Date.now() + searchMs;
    while (Date.now() < end) {
      const covers = coversOnWall(current());
      const cover = covers[Math.floor(Math.random() * covers.length)];
      if (cover && !prefersReducedMotion()) {
        cellRefs.current[cover.index]?.animate(NUDGE, { duration: 800, easing: "ease-in-out" });
      }
      await step(wait(260));
    }
  }

  function start({ quick = false, searchMs = SEARCH_MS }: StartOptions = {}): Promise<boolean> {
    return run(async (step) => {
      const card = cardStorage.get();
      const opening = createSession(card, matchesMedia(WIDE_SCREEN));
      if (opening.pool.length < MIN_TITLES) return commit({ ...opening, phase: "empty" });

      commit(opening);
      window.scrollTo(0, 0);
      if (quick) {
        commit(titleCellIndexes(opening).reduce((next, index) => stockCell(next, index, false), opening));
      } else {
        await stockWithAnimation(step, searchMs);
      }

      // Picks can only come from the wall. The receipt depends on that being true.
      const picks = choosePicks(coversOnWall(current()).map(({ titleId }) => titleId), card);
      for (const slot of SLOTS) {
        const titleId = picks[slot];
        if (!titleId) continue;
        if (quick) commit(pullToShelf(current(), slot, { titleId, role: PICK_ROLES[slot], inFlight: false }));
        else await flyToShelf(step, slot, titleId);
      }

      settle("Tap a case to flip it over.");
      if (!quick) headingRef.current?.focus({ preventScroll: true });
    });
  }

  // ----- Swapping -----

  async function swap(slots: readonly SlotIndex[], reason?: SwapReason) {
    if (!isReady()) return;
    await run(async (step) => {
      const firstPick = current().picks[slots[0]];
      const rejected = firstPick ? getTitle(firstPick.titleId) : undefined;
      const plan = planSwap(rejected, reason);
      if (rejected && reason === "seen") {
        const card = cardStorage.get();
        cardStorage.set({ ...card, seen: addEntry(card.seen, rejected.title, MAX_SEEN) });
      }

      const isClearing = Boolean(plan.alsoClear);
      const available = [...coversOnWall(current()).map(({ titleId }) => titleId), ...current().pool];
      const leavesSomething = available.some((id) => !plan.alsoClear?.(getTitle(id)));
      const shouldClear = (id: string) => leavesSomething && Boolean(plan.alsoClear?.(getTitle(id)));

      announce("Putting it back on the shelf.");
      if (isClearing) {
        await clearSimilar(step, slots[0], shouldClear);
      } else {
        for (const slot of slots) await returnToWall(step, slot, "spine");
      }

      await restock(step, spineIndexes(current()));
      if (isClearing) {
        await step(pause(350));
        await step(bringIntoView(storeRef.current));
      }

      let ranOut = false;
      for (const slot of slots) {
        const covers = coversOnWall(current()).map(({ titleId }) => titleId);
        const titleId = chooseForRole(PICK_ROLES[slot], covers, cardStorage.get());
        if (titleId) await flyToShelf(step, slot, titleId);
        else ranOut = true;
      }

      if (ranOut) settle("That's every title that fits your card. Change your card for more.");
      else settle(leavesSomething ? plan.message : (plan.fallbackMessage ?? plan.message));
      pickRefs.current[slots[0]]?.focus({ preventScroll: true });
    });
  }

  /** Sends the pick back, then turns every similar title on the wall spine-out. */
  async function clearSimilar(step: Step, slot: SlotIndex, shouldClear: (titleId: string) => boolean) {
    const pick = current().picks[slot];
    const from = pickRect(slot);
    commit(setPick(current(), slot, null));
    await step(bringIntoView(wallRef.current));

    const index = pick ? findReturnCell(current(), pick.titleId) : undefined;
    if (pick && from && index !== undefined) {
      // The page just scrolled, so start from above the wall instead of the old spot.
      const start = new DOMRect(from.left, Math.min(from.top, 0) - 60, from.width, from.height);
      await step(fly(pick.titleId, start, cellRect(index), 520));
      commit(turnSpineOut(current(), index, pick.titleId));
    }

    for (const cover of coversOnWall(current()).filter(({ titleId }) => shouldClear(titleId))) {
      commit(turnSpineOut(current(), cover.index, cover.titleId));
      await step(pause(110));
    }
    commit({ ...current(), pool: current().pool.filter((id) => !shouldClear(id)) });
    await step(pause(600));
  }

  async function freshPull() {
    if (!isReady()) return;
    if (!current().pool.length) {
      announce("That's every sample title that fits your card. Change your card for more.");
      await bringIntoView(storeRef.current);
      return;
    }
    await run(async (step) => {
      announce("Restocking the wall. Your picks are staying put.");
      for (const { index, titleId } of coversOnWall(current())) {
        commit(turnSpineOut(current(), index, titleId));
        await step(pause(45));
      }
      await step(pause(350));
      await restock(step, spineIndexes(current()));
      announce("Fresh titles on the wall.");
      freshPullRef.current?.focus({ preventScroll: true });
    });
  }

  /** Swaps a pick for a title someone chose from the wall themselves. */
  async function replacePick(slot: SlotIndex, titleId: string) {
    if (!isReady()) return;
    await run(async (step) => {
      await step(bringIntoView(storeRef.current));
      await returnToWall(step, slot, "cover");
      await flyToShelf(step, slot, titleId, "Your pull");
      settle(`${getTitle(titleId).title} is on your shelf.`);
      pickRefs.current[slot]?.focus({ preventScroll: true });
    });
  }

  /** Marks a pick as the one being watched and returns its title. */
  function lockIn(slot: SlotIndex): string | undefined {
    const titleId = current().picks[slot]?.titleId;
    if (titleId) commit({ ...current(), lockedId: titleId });
    return titleId;
  }

  // The wall has a different number of spots on phones and desktops.
  useEffect(() => {
    const query = window.matchMedia(WIDE_SCREEN);
    const handleChange = () => {
      const latest = sessionRef.current;
      if (latest?.phase === "ready" && !isBusy()) commit(relayout(latest, query.matches));
    };
    query.addEventListener("change", handleChange);
    return () => query.removeEventListener("change", handleChange);
  }, [commit, isBusy]);

  return {
    session,
    announcement,
    flight,
    refs: { storeRef, wallRef, headingRef, freshPullRef, cellRefs, pickRefs, flyerRef },
    isReady,
    pickRect,
    close: cancel,
    start,
    swap,
    freshPull,
    replacePick,
    lockIn,
    /** Lets the development jump bar set up states that are slow to reach by hand. */
    overwriteSession: (change: (session: StoreSession) => StoreSession) => commit(change(current())),
  };
}

export type VideoStore = ReturnType<typeof useVideoStore>;
