import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { addEntry, MAX_SEEN, type MembershipCard } from "@/lib/card/card";
import { cardStorage } from "@/lib/card/cardStorage";
import { getTitle } from "@/lib/catalog";
import { dailyLimitMessage } from "@/lib/dailyLimit";
import { buildPool, chooseForRole, choosePicks, PICK_ROLES } from "@/lib/matching/matching";
import type { Reply } from "@/lib/postJson";
import { fetchCandidates, fetchPicks } from "@/lib/recommendations/client";
import { applyUnderstood, recognizedOnly } from "@/lib/recommendations/favorites";
import type { Candidates } from "@/lib/recommendations/schema";
import {
  addToPool, applyCard, coversOnWall, createSession, findReturnCell, MIN_TITLES, pullToShelf, relayout, setCell, setPick,
  SLOTS, spineIndexes, stockCell, titleCellIndexes, turnSpineOut,
  type Pick, type SlotIndex, type SlotSelection, type StoreSession,
} from "@/lib/store/session";
import { planSwap, verdictFor, type SwapReason } from "@/lib/store/swapReasons";
import { remember, type Taste, type Verdict } from "@/lib/taste/taste";
import { tasteStorage } from "@/lib/taste/tasteStorage";
import { matchesMedia, pause, prefersReducedMotion, wait, WIDE_SCREEN } from "./media";
import { useFlight } from "./useFlight";
import { useFlow, type Step } from "./useFlow";
import { checkStreaming } from "./useStreaming";

export interface Announcement {
  /** Changes every time, so screen readers repeat a message that hasn't changed. */
  id: number;
  text: string;
}

interface StartOptions {
  /** Skip the AI and the animation, and go straight to picks from the sample titles. */
  quick?: boolean;
  /** The shortest time to spend on "Narrowing it down". */
  searchMs?: number;
}

const SEARCH_MS = 900;
const READY_MESSAGE = "Tap an anime to see what it's about.";
const NOTHING_LEFT = "That's every title that fits your card. Change your card for more.";
const NUDGE = [
  { transform: "none" },
  { transform: "translateY(-11px) scale(1.07) rotate(-2deg)", offset: 0.4 },
  { transform: "translateY(-11px) scale(1.07) rotate(-2deg)", offset: 0.6 },
  { transform: "none" },
];

function scrollBehavior(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}

function learn(titleId: string, verdict: Verdict) {
  tasteStorage.set(remember(tasteStorage.get(), getTitle(titleId), verdict));
}

/** Why a search for more titles came back with none. */
function whyNoneArrived(reply: Reply<Candidates>): string {
  if (reply.status === "limited") return dailyLimitMessage(reply.resetsAt, "");
  return reply.status === "failed" ? "We couldn't reach the AI for more titles. Try again in a minute." : NOTHING_LEFT;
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
  const { run: runFlow, cancel, isBusy } = useFlow();
  const beforeFlow = useRef<StoreSession | null>(null);
  const whenClosed = useRef<{ card: MembershipCard; taste: Taste } | null>(null);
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

  /** Remembers the store as it was, so leaving halfway through doesn't lose any picks. */
  function run(flow: (step: Step) => Promise<void>) {
    if (!isBusy()) beforeFlow.current = sessionRef.current;
    return runFlow(flow);
  }

  function close() {
    if (isBusy()) {
      sessionRef.current = beforeFlow.current;
      setSession(beforeFlow.current);
    }
    cancel();
    whenClosed.current = { card: cardStorage.get(), taste: tasteStorage.get() };
  }

  /** Reopens the store with the same picks. The wall follows the card if it was edited. */
  function resume() {
    const card = cardStorage.get();
    const taste = tasteStorage.get();
    const hasChanged = card !== whenClosed.current?.card || taste !== whenClosed.current.taste;
    if (hasChanged) commit(applyCard(current(), card, taste));
    announce(hasChanged ? "Your picks are the same. The wall now follows your new card." : READY_MESSAGE);
    headingRef.current?.focus({ preventScroll: true });
  }

  const isReady = () => sessionRef.current?.phase === "ready" && !isBusy();

  // ----- Moves -----

  const cellRect = (index: number) => cellRefs.current[index]?.getBoundingClientRect();
  const pickRect = (slot: SlotIndex) => pickRefs.current[slot]?.getBoundingClientRect();

  async function flyToShelf(step: Step, slot: SlotIndex, pick: Omit<Pick, "inFlight">) {
    const { titleId } = pick;
    const source = coversOnWall(current()).find((cover) => cover.titleId === titleId);
    const from = source && cellRect(source.index);
    commit(pullToShelf(current(), slot, { ...pick, inFlight: true }));
    await step(fly({ titleId, from, to: pickRect(slot), durationMs: 640 }));
    commit(setPick(current(), slot, { ...pick, inFlight: false }));
  }

  async function returnToWall(step: Step, slot: SlotIndex, face: "spine" | "cover") {
    const pick = current().picks[slot];
    if (!pick) return;
    const from = pickRect(slot);
    commit(setPick(current(), slot, null));

    const index = findReturnCell(current(), pick.titleId);
    if (index === undefined) return;
    await step(fly({ titleId: pick.titleId, from, to: cellRect(index), durationMs: 520 }));
    commit(setCell(current(), index, { kind: "title", face, titleId: pick.titleId, flip: true }));
  }

  async function restock(step: Step, indexes: readonly number[]) {
    for (const index of indexes) {
      if (!current().pool.length) return;
      commit(stockCell(current(), index, true));
      await step(pause(80));
    }
  }

  /** Looks up where the picks stream before anyone opens them. */
  function checkPicks() {
    for (const pick of current().picks) if (pick) void checkStreaming(pick.titleId);
  }

  function settle(message: string) {
    commit({ ...current(), phase: "ready" });
    announce(message);
  }

  // ----- Opening -----

  /** Nudges cases on the wall until the work is done. */
  async function searchWall<T>(step: Step, work: Promise<T>, minimumMs = 0): Promise<T> {
    let isDone = false;
    const result = Promise.all([work, wait(minimumMs)]).then(([value]) => value).finally(() => {
      isDone = true;
    });
    while (!isDone) {
      const covers = coversOnWall(current()).map(({ index }) => index);
      const indexes = covers.length ? covers : titleCellIndexes(current());
      const index = indexes[Math.floor(Math.random() * indexes.length)];
      if (!prefersReducedMotion()) {
        cellRefs.current[index]?.animate(NUDGE, { duration: 800, easing: "ease-in-out" });
      }
      await step(Promise.race([result, wait(260)]));
    }
    return step(result);
  }

  async function stockWall(step: Step) {
    for (const index of titleCellIndexes(current())) {
      const hasMore = current().pool.length > 0;
      commit(stockCell(current(), index, true));
      if (hasMore) await step(wait(prefersReducedMotion() ? 30 : 110));
    }
  }

  /** Opens with sample titles and theme matching only. */
  function openQuickly(card: MembershipCard) {
    const taste = tasteStorage.get();
    const opening = createSession(card, matchesMedia(WIDE_SCREEN), buildPool(card, taste));
    if (opening.pool.length < MIN_TITLES) return commit({ ...opening, phase: "empty" });
    commit(titleCellIndexes(opening).reduce((next, index) => stockCell(next, index, false), opening));
    const picks = choosePicks(coversOnWall(current()).map(({ titleId }) => titleId), card, taste);
    for (const slot of SLOTS) {
      const titleId = picks[slot];
      if (titleId) commit(pullToShelf(current(), slot, { titleId, role: PICK_ROLES[slot], chosenBy: "matching", inFlight: false }));
    }
    settle(READY_MESSAGE);
  }

  function start({ quick = false, searchMs = SEARCH_MS }: StartOptions = {}): Promise<boolean> {
    return run(async (step) => {
      const typedCard = cardStorage.get();
      const taste = tasteStorage.get();
      window.scrollTo(0, 0);
      if (quick) return openQuickly(typedCard);

      commit(createSession(typedCard, matchesMedia(WIDE_SCREEN), []));
      announce("Checking the back room for titles that fit your card.");
      const suggestReply = await searchWall(step, fetchCandidates(typedCard, taste));
      const suggested = suggestReply.status === "answered" ? suggestReply.answer : undefined;
      const { card, unrecognized } = applyUnderstood(typedCard, suggested?.understood ?? []);
      cardStorage.set(card);

      // Sample titles that fit the card top up the wall and keep swaps going.
      const pool = [...new Set([...(suggested?.ids ?? []), ...buildPool(card, taste)])];
      if (pool.length < MIN_TITLES) return commit({ ...current(), phase: "empty" });
      commit({ ...current(), pool, stockedBy: suggested?.ids.length ? "ai" : "samples", unrecognized });

      // Picks can only come from the wall. The receipt depends on that being true.
      const wallIds = pool.slice(0, titleCellIndexes(current()).length);
      const basis = recognizedOnly(card, unrecognized);
      const canAskAi = suggested && basis.favorites.length > 0;
      const choosing = canAskAi ? fetchPicks(basis, taste, wallIds) : Promise.resolve(undefined);
      announce("Stocking the wall.");
      await stockWall(step);
      announce("Narrowing it down to three.");
      const pickReply = await searchWall(step, choosing, searchMs);
      const chosen = pickReply?.status === "answered" ? pickReply.answer : undefined;

      if (chosen) {
        const picks = Object.values(chosen);
        const notes = Object.fromEntries(picks.map(({ candidateId, favorite, reason }) =>
          [candidateId, { heading: `Because you liked ${favorite}`, body: reason }]));
        commit({ ...current(), notes });
      }
      const picks = chosen
        ? [chosen.safeBet, chosen.wildCard, chosen.hiddenGem].map(({ candidateId }) => candidateId)
        : choosePicks(wallIds, basis, taste);
      for (const slot of SLOTS) {
        const titleId = picks[slot];
        if (titleId) await flyToShelf(step, slot, { titleId, role: PICK_ROLES[slot], chosenBy: chosen ? "ai" : "matching" });
      }

      const skipped = unrecognized.length ? `We didn't recognize ${unrecognized.join(" or ")}. ` : "";
      const limited = [suggestReply, pickReply].find((reply) => reply?.status === "limited");
      const basedOnRest = suggested && !canAskAi;
      let fallback = "We couldn't reach the AI, so we matched these by theme. ";
      if (limited) fallback = dailyLimitMessage(limited.resetsAt);
      else if (basedOnRest) fallback = "We went by the rest of your card. ";
      settle(skipped + (chosen ? "" : fallback) + READY_MESSAGE);
      checkPicks();
      headingRef.current?.focus({ preventScroll: true });
    });
  }

  // ----- Swapping -----

  async function swap(slots: SlotSelection, reason?: SwapReason) {
    if (!isReady()) return;
    await run(async (step) => {
      const firstPick = current().picks[slots[0]];
      const rejected = firstPick ? getTitle(firstPick.titleId) : undefined;
      const { message, clearing } = planSwap(rejected, reason);
      if (rejected && reason === "seen") {
        const card = cardStorage.get();
        cardStorage.set({ ...card, seen: addEntry(card.seen, rejected.title, MAX_SEEN) });
      }
      const verdict = verdictFor(reason);
      for (const slot of slots) {
        const pick = current().picks[slot];
        if (pick && verdict) learn(pick.titleId, verdict);
      }

      const available = [...coversOnWall(current()).map(({ titleId }) => titleId), ...current().pool];
      const leavesSomething = available.some((id) => !clearing?.matches(getTitle(id)));
      const shouldClear = (id: string) => leavesSomething && Boolean(clearing?.matches(getTitle(id)));

      announce("Putting it back on the shelf.");
      if (clearing) {
        await clearSimilar(step, slots[0], shouldClear);
      } else {
        for (const slot of slots) await returnToWall(step, slot, "spine");
      }

      await restock(step, spineIndexes(current()));
      if (clearing) {
        await step(pause(350));
        await step(bringIntoView(storeRef.current));
      }

      let ranOut = false;
      for (const slot of slots) {
        const covers = coversOnWall(current()).map(({ titleId }) => titleId);
        const titleId = chooseForRole(PICK_ROLES[slot], covers, {
          card: recognizedOnly(cardStorage.get(), current().unrecognized),
          taste: tasteStorage.get(),
          others: current().picks.flatMap((pick) => pick?.titleId ?? []),
        });
        if (titleId) await flyToShelf(step, slot, { titleId, role: PICK_ROLES[slot], chosenBy: "matching" });
        else ranOut = true;
      }

      if (ranOut) settle("That was the last one on the wall. Restock it for more.");
      else settle(clearing && !leavesSomething ? clearing.fallbackMessage : message);
      checkPicks();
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
      await step(fly({ titleId: pick.titleId, from: start, to: cellRect(index), durationMs: 520 }));
      commit(turnSpineOut(current(), index, pick.titleId));
    }

    for (const cover of coversOnWall(current()).filter(({ titleId }) => shouldClear(titleId))) {
      commit(turnSpineOut(current(), cover.index, cover.titleId));
      await step(pause(110));
    }
    commit({ ...current(), pool: current().pool.filter((id) => !shouldClear(id)) });
    await step(pause(600));
  }

  /** Turns every cover away, then shows as many new titles as the pool has. */
  async function replaceCovers(step: Step) {
    for (const { index, titleId } of coversOnWall(current())) {
      commit(turnSpineOut(current(), index, titleId));
      await step(pause(45));
    }
    await step(pause(350));
    await restock(step, spineIndexes(current()));
  }

  /** Asks for titles that haven't been on the wall or in the pool. */
  async function findMore(step: Step): Promise<Reply<Candidates>> {
    const { stocked, pool } = current();
    const reply = await searchWall(step, fetchCandidates(cardStorage.get(), tasteStorage.get(), [...stocked, ...pool]));
    if (reply.status === "answered" && reply.answer.ids.length) {
      commit({ ...addToPool(current(), reply.answer.ids), stockedBy: "ai" });
    }
    return reply;
  }

  async function freshPull() {
    if (!isReady()) return;
    await run(async (step) => {
      // What we already have goes up right away. Searching for more takes a few seconds.
      const hadSome = current().pool.length > 0;
      if (hadSome) {
        announce("Restocking the wall. Your three picks are staying put.");
        await replaceCovers(step);
      }
      // Each search counts toward the daily limit, so a few empty spots can wait for the next pull.
      const isMostlyEmpty = coversOnWall(current()).length < titleCellIndexes(current()).length / 2;
      if (!hadSome || isMostlyEmpty) {
        announce("Checking the back room for more titles.");
        const reply = await findMore(step);
        if (!current().pool.length) {
          announce(`${hadSome ? "Those were the last ones we had. " : ""}${whyNoneArrived(reply)}`);
          await step(bringIntoView(storeRef.current));
          return;
        }
        if (hadSome) await restock(step, spineIndexes(current()));
        else await replaceCovers(step);
      }
      announce("The wall has new titles.");
      freshPullRef.current?.focus({ preventScroll: true });
    });
  }

  /** Swaps a pick for a title someone chose from the wall themselves. */
  async function replacePick(slot: SlotIndex, titleId: string) {
    if (!isReady()) return;
    await run(async (step) => {
      await step(bringIntoView(storeRef.current));
      await returnToWall(step, slot, "cover");
      await flyToShelf(step, slot, { titleId, role: "Your pull", chosenBy: "you" });
      learn(titleId, "pulled");
      settle(`${getTitle(titleId).title} is on your shelf.`);
      checkPicks();
      pickRefs.current[slot]?.focus({ preventScroll: true });
    });
  }

  /** Marks a pick as the one being watched and returns its title. */
  function lockIn(slot: SlotIndex): string | undefined {
    const titleId = current().picks[slot]?.titleId;
    if (titleId) {
      commit({ ...current(), lockedId: titleId });
      learn(titleId, "watching");
    }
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
    close,
    resume,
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
