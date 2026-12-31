import { describe, expect, it } from "vitest";
import { EMPTY_CARD, type MembershipCard } from "@/lib/card/card";
import { getTitle } from "@/lib/catalog";
import { howPicked, receiptLines, stackOrder } from "./receipt";
import {
  addToPool, applyCard, coversOnWall, createSession, findReturnCell, isWallLow, neighborSlot, pullToShelf, relayout,
  setPick, stockCell, titleCellIndexes, turnSpineOut, type Pick, type StoreSession,
} from "./session";
import { fitsCard } from "@/lib/matching/matching";
import { remember } from "@/lib/taste/taste";
import { planSwap, verdictFor } from "./swapReasons";

const card: MembershipCard = { ...EMPTY_CARD, favorites: ["Breaking Bad", "Severance", "Dark"] };

function stockedSession(isWide = true): StoreSession {
  const session = createSession(card, isWide);
  return titleCellIndexes(session).reduce((next, index) => stockCell(next, index, false), session);
}

describe("stocking", () => {
  it("fills the wall from the pool without repeats", () => {
    const session = stockedSession(false);
    const ids = coversOnWall(session).map(({ titleId }) => titleId);
    expect(ids).toHaveLength(12);
    expect(new Set(ids).size).toBe(12);
    expect(session.stocked).toEqual(ids);
    expect(session.pool.some((id) => ids.includes(id))).toBe(false);
  });

  it("leaves a spot spine-out when the pool runs dry", () => {
    const session = stockCell({ ...createSession(card, true), pool: [] }, 1, true);
    expect(session.cells[1]).toMatchObject({ face: "spine", titleId: null });
  });
});

describe("pulling a case", () => {
  it("leaves a gap that the case can go back to", () => {
    const before = stockedSession();
    const { index, titleId } = coversOnWall(before)[4];
    const after = pullToShelf(before, 1, { titleId, role: "Wild card", chosenBy: "ai", inFlight: false });
    expect(after.cells[index]).toEqual({ kind: "title", face: "out", titleId });
    expect(after.picks[1]?.titleId).toBe(titleId);
    expect(findReturnCell(after, titleId)).toBe(index);
    expect(before.picks[1]).toBeNull(); // the old session is untouched
  });
});

describe("relayout", () => {
  it("keeps picks and never loses or repeats a title", () => {
    const wide = stockedSession();
    const { titleId } = coversOnWall(wide)[0];
    const session = pullToShelf(wide, 0, { titleId, role: "Safe bet", chosenBy: "ai", inFlight: false });
    const narrow = relayout(session, false);
    const everything = [titleId, ...coversOnWall(narrow).map((cover) => cover.titleId), ...narrow.pool];
    expect(narrow.picks).toEqual(session.picks);
    expect(new Set(everything).size).toBe(everything.length);
    expect(everything).toHaveLength(coversOnWall(wide).length + wide.pool.length);
  });
});

describe("isWallLow", () => {
  it("is true once two thirds of the covers are gone", () => {
    let session: StoreSession = { ...stockedSession(), phase: "ready" };
    expect(isWallLow(session)).toBe(false);
    for (const { index } of coversOnWall(session).slice(6)) session = turnSpineOut(session, index, null);
    expect(isWallLow(session)).toBe(true);
  });
});

describe("planSwap", () => {
  it("clears longer or darker titles only when asked to", () => {
    const deathNote = getTitle("death-note");
    expect(planSwap(deathNote, "long").clearing?.matches(getTitle("fruits-basket"))).toBe(true);
    expect(planSwap(deathNote, "dark").clearing?.matches(getTitle("erased"))).toBe(true);
    expect(planSwap(deathNote, "nope").clearing).toBeUndefined();
  });
});

describe("verdictFor", () => {
  it("only learns from reasons that say something about taste", () => {
    expect([undefined, "nope", "dark", "long", "seen"].map((reason) => verdictFor(reason as Parameters<typeof verdictFor>[0])))
      .toEqual(["swapped", "nope", "dark", undefined, undefined]);
  });
});

describe("addToPool", () => {
  it("adds only titles that are new to the store", () => {
    const session = { ...stockedSession(), pool: ["monster"] };
    expect(addToPool(session, ["monster", session.stocked[0], "one-piece"]).pool).toEqual(["monster", "one-piece"]);
  });
});

describe("the receipt", () => {
  it("lists the picks and marks the one being watched", () => {
    const session = setPick({ ...stockedSession(false), lockedId: "death-note" }, 0, {
      titleId: "death-note", role: "Safe bet", chosenBy: "ai", inFlight: false,
    });
    expect(receiptLines(session)).toEqual([
      { titleId: "death-note", role: "Safe bet", title: "Death Note", length: "37 episodes", isWatching: true },
    ]);
  });

  it("puts the one being watched on top of the stack, if it's still a pick", () => {
    const pick = (titleId: string): Pick => ({ titleId, role: "Safe bet", chosenBy: "ai", inFlight: false });
    const session: StoreSession = { ...stockedSession(false), picks: [pick("monster"), pick("death-note"), pick("odd-taxi")] };
    expect(stackOrder(session)).toEqual(["monster", "death-note", "odd-taxi"]);
    expect(stackOrder({ ...session, lockedId: "odd-taxi" })).toEqual(["odd-taxi", "monster", "death-note"]);
    expect(stackOrder({ ...session, lockedId: "haikyu" })).toEqual(["monster", "death-note", "odd-taxi"]);
  });
});

describe("neighborSlot", () => {
  it("goes around, and skips empty spots", () => {
    const pick: Pick = { titleId: "monster", role: "Safe bet", chosenBy: "ai", inFlight: false };
    expect(neighborSlot([pick, pick, pick], 2, 1)).toBe(0);
    expect(neighborSlot([pick, pick, pick], 0, -1)).toBe(2);
    expect(neighborSlot([pick, null, pick], 0, 1)).toBe(2);
    expect(neighborSlot([pick, null, null], 0, 1)).toBe(0);
  });
});

describe("howPicked", () => {
  const pick = (chosenBy: Pick["chosenBy"]): Pick => ({ titleId: "monster", role: "Safe bet", chosenBy, inFlight: false });
  const base = { ...stockedSession(), stockedBy: "ai" } as const;

  it("credits whoever chose the picks on the shelf", () => {
    expect(howPicked({ ...base, picks: [pick("ai"), pick("ai"), pick("ai")] })).toMatch(/AI suggested titles.* AI chose all of your picks from it\.$/);
    expect(howPicked({ ...base, picks: [pick("matching"), pick("matching"), pick("matching")] })).toMatch(/AI suggested titles.* Theme and story matching chose all/);
    expect(howPicked({ ...base, picks: [pick("ai"), pick("matching"), pick("you")] })).toMatch(
      /AI chose 1, theme and story matching chose 1 and you chose 1\.$/,
    );
  });
});

describe("applyCard", () => {
  it("removes covers that no longer fit, and keeps the picks", () => {
    const wall = stockedSession();
    const { titleId } = coversOnWall(wall)[0];
    const session = pullToShelf(wall, 0, { titleId, role: "Safe bet", chosenBy: "ai", inFlight: false });
    const edited: MembershipCard = { ...card, time: "movie", avoid: ["Gore"] };
    const next = applyCard(session, edited);
    const offered = [...coversOnWall(next).map((cover) => cover.titleId), ...next.pool];
    expect(offered.length).toBeGreaterThan(0);
    expect(offered.filter((id) => !fitsCard(getTitle(id), edited))).toEqual([]);
    expect(new Set(offered).size).toBe(offered.length);
    expect(next.picks).toEqual(session.picks);
  });

  it("removes a title they said no to", () => {
    const wall = stockedSession();
    const { titleId } = coversOnWall(wall)[0];
    const next = applyCard(wall, card, remember([], getTitle(titleId), "nope"));
    expect([...coversOnWall(next).map((cover) => cover.titleId), ...next.pool]).not.toContain(titleId);
  });
});
