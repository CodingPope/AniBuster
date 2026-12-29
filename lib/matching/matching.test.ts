import { describe, expect, it } from "vitest";
import { EMPTY_CARD, type MembershipCard } from "@/lib/card/card";
import { getTitle, TITLES } from "@/lib/catalog";
import { hoursToWatch } from "@/lib/catalog/describe";
import { buildPool, choosePicks, fitsCard, staffNote } from "./matching";

const card: MembershipCard = {
  ...EMPTY_CARD,
  favorites: ["Breaking Bad", "Severance", "Dark"],
  moods: ["Dark"],
  experience: "few",
};

describe("fitsCard", () => {
  it("respects the time someone has", () => {
    for (const title of TITLES.filter((item) => fitsCard(item, { ...card, time: "night" }))) {
      expect(hoursToWatch(title)).toBeLessThanOrEqual(5);
    }
  });

  it("leaves out favorites, seen titles, unfinished stories and avoided content", () => {
    const deathNote = getTitle("death-note");
    expect(fitsCard(deathNote, card)).toBe(true);
    expect(fitsCard(deathNote, { ...card, seen: ["death note"] })).toBe(false);
    expect(fitsCard(deathNote, { ...card, favorites: ["Death Note"] })).toBe(false);
    expect(fitsCard(deathNote, { ...card, avoid: ["Self-harm or suicide"] })).toBe(false);
    expect(fitsCard(getTitle("vinland-saga"), { ...card, completeOnly: true })).toBe(false);
  });
});

describe("choosePicks", () => {
  it("returns three different titles from the ones offered", () => {
    const pool = buildPool(card).slice(0, 15);
    const picks = choosePicks(pool, card);
    expect(new Set(picks).size).toBe(3);
    for (const id of picks) expect(pool).toContain(id);
  });

  it("leaves slots open when there aren't enough titles", () => {
    expect(choosePicks(["death-note"], card)).toEqual([undefined, undefined, "death-note"]);
  });
});

describe("staffNote", () => {
  it("credits the favorite with the most in common, without describing it", () => {
    const title = getTitle("death-note");
    expect(staffNote(title, card)).toEqual({
      heading: "Because you liked Breaking Bad",
      body: title.staffLine,
    });
  });

  it("is honest when nothing on the card matches", () => {
    const note = staffNote(getTitle("death-note"), { ...card, favorites: ["A show we don't know"] });
    expect(note.heading).toBe("You mentioned A show we don't know");
    expect(note.body).toContain("Nothing on your card is a close match");
  });
});
