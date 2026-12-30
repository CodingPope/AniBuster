import { describe, expect, it } from "vitest";
import { addEntry, EMPTY_CARD, MAX_SEEN, type MembershipCard } from "@/lib/card/card";
import { getTitle, TITLES } from "@/lib/catalog";
import { COMMITMENTS, commitmentOf } from "@/lib/catalog/describe";
import { remember, type Taste } from "@/lib/taste/taste";
import { DIMENSIONS, pack, registerVectors } from "@/lib/taste/vectors";
import { buildPool, chooseForRole, choosePicks, connectedFavorites, fitsCard, sameness, staffNote } from "./matching";

const card: MembershipCard = {
  ...EMPTY_CARD,
  favorites: ["Breaking Bad", "Severance", "Dark"],
  moods: ["Dark"],
  experience: "few",
};

describe("fitsCard", () => {
  it("respects the time someone has", () => {
    for (const time of COMMITMENTS) {
      const fitting = TITLES.filter((item) => fitsCard(item, { ...card, time }));
      expect(fitting.length).toBeGreaterThan(3);
      for (const title of fitting) expect(commitmentOf(title)).toBe(time);
    }
  });

  it("leaves out favorites, seen titles, unfinished stories and avoided content", () => {
    const deathNote = getTitle("death-note");
    expect(fitsCard(deathNote, card)).toBe(true);
    expect(fitsCard(deathNote, { ...card, seen: ["death note"] })).toBe(false);
    expect(fitsCard(deathNote, { ...card, favorites: ["Death Note"] })).toBe(false);
    expect(fitsCard(deathNote, { ...card, avoid: ["Self-harm or suicide"] })).toBe(false);
    expect(fitsCard(getTitle("vinland-saga"), { ...card, time: "haul", completeOnly: true })).toBe(false);
  });

  it("knows a favorite under any of its names", () => {
    const longCard = { ...card, time: "haul" as const };
    const demonSlayer = getTitle("demon-slayer");
    for (const name of ["Demon Slayer: Kimetsu no Yaiba", "kimetsu no yaiba", "demon-slayer"]) {
      expect(fitsCard(demonSlayer, { ...longCard, favorites: [name] })).toBe(false);
    }
    const vivy = { ...demonSlayer, title: "Vivy -Fluorite Eye's Song-" };
    expect(fitsCard(vivy, longCard)).toBe(true);
    expect(fitsCard(vivy, { ...longCard, favorites: ["Vivy: Fluorite Eye\u2019s Song"] })).toBe(false);
  });

  it("remembers a seen title that is too long for the card to store whole", () => {
    const title = "I Was Reincarnated as the 7th Prince so I Can Take My Time Perfecting My Magical Ability";
    expect(fitsCard({ ...getTitle("demon-slayer"), title }, { ...card, time: "haul", seen: addEntry([], title, MAX_SEEN) })).toBe(false);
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

describe("learning from choices", () => {
  const learn = (choices: Array<[string, Parameters<typeof remember>[2]]>) =>
    choices.reduce<Taste>((taste, [id, verdict]) => remember(taste, getTitle(id), verdict), []);
  const sharing = (id: string, taste: Taste) => {
    const themes = getTitle(id).themes.slice(0, 2);
    const ranks = buildPool(card, taste).flatMap((other, rank) => (themes.every((theme) => getTitle(other).themes.includes(theme)) ? [rank] : []));
    return ranks.reduce((total, rank) => total + rank, 0) / ranks.length;
  };

  it("never offers a title again after a no or once it was chosen to watch", () => {
    const [first, second, third] = buildPool(card);
    const pool = buildPool(card, learn([[first, "nope"], [second, "watching"], [third, "swapped"]]));
    expect(pool).not.toContain(first);
    expect(pool).not.toContain(second);
    expect(pool).toContain(third);
  });

  it("moves titles like the ones they chose up, and like the ones they turned down away", () => {
    const [chosen, turnedDown] = [learn([["haikyu", "pulled"]]), learn([["haikyu", "nope"]])];
    const other = { ...card, favorites: ["Ted Lasso", "Dark", "Severance"], time: "weeks" as const };
    const rankOf = (taste: Taste) => buildPool(other, taste).indexOf("ping-pong") + buildPool({ ...other, time: "short" }, taste).indexOf("ping-pong");
    expect(rankOf(chosen)).toBeLessThanOrEqual(rankOf(turnedDown));
    expect(sharing("death-note", learn([["death-note", "nope"], ["monster", "nope"]]))).toBeGreaterThan(sharing("death-note", []));
  });
});

describe("wild cards", () => {
  const unrelated = TITLES.filter(({ themes }) => !themes.some((theme) => ["Crime", "Dark", "Psychological", "Slow burn"].includes(theme)));
  const crimeCard = { ...card, favorites: ["Breaking Bad"], moods: [] };

  it("need something in common with a favorite", () => {
    const ids = [...unrelated.map(({ id }) => id), "monster"];
    expect(chooseForRole("Wild card", ids, { card: crimeCard })).toBe("monster");
  });

  it("still fill the spot when nothing on the wall connects", () => {
    expect(chooseForRole("Wild card", unrelated.map(({ id }) => id), { card: crimeCard })).toBeDefined();
  });

  it("avoid a title that is nearly the same as another pick", () => {
    const [monster] = [getTitle("monster")];
    const ids = TITLES.filter(({ id }) => id !== "monster").map(({ id }) => id);
    const alone = getTitle(chooseForRole("Safe bet", ids, { card: crimeCard }) ?? "");
    const beside = getTitle(chooseForRole("Safe bet", ids, { card: crimeCard, others: [alone.id] }) ?? "");
    expect(sameness(beside, alone)).toBeLessThan(1);
    expect(sameness(monster, monster)).toBe(1);
  });
});

describe("comparing stories", () => {
  const axis = (...values: number[]) => pack([...values, ...Array<number>(DIMENSIONS - values.length).fill(0)]);

  it("finds a link that themes miss, and ignores a single shared theme when the stories differ", () => {
    registerVectors({
      favorites: { "A quiet show": axis(1, 0) },
      titles: { "haikyu": axis(0.9, 0.3), "monster": axis(-0.2, 1) },
    });
    const quiet = { ...card, favorites: ["A quiet show"] };
    expect(connectedFavorites(getTitle("haikyu"), quiet)).toEqual(["A quiet show"]);
    expect(connectedFavorites(getTitle("monster"), quiet)).toEqual([]);
    expect(chooseForRole("Wild card", ["monster", "haikyu"], { card: quiet })).toBe("haikyu");
    expect(staffNote(getTitle("haikyu"), quiet).heading).toBe("Because you liked A quiet show");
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
