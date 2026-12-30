import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { nameKey } from "@/lib/names";
import { TITLES } from "./index";
import { mergeOptions } from "./favoriteOptions";

const titlesOf = (options: ReturnType<typeof mergeOptions>) => options.map(({ title }) => title);

it("labels a movie or show that shares its name with a different anime", () => {
  const titles = titlesOf(mergeOptions([
    { title: "Monster", type: "Movie", year: 2003 },
    { title: "One Piece", type: "TV", year: 2023 },
    { title: "Your Name.", type: "Movie", year: 2016 },
    { title: "Bleach", type: "Anime", year: 2004 },
    { title: "Bleach", type: "Movie", year: 2018 },
  ]));
  expect(titles).toEqual(expect.arrayContaining(["Monster", "Monster (2003 movie)", "One Piece (2023 TV show)", "Bleach (2018 movie)"]));
  expect(titles).not.toContain("Your Name."); // the same film as our "Your Name"
});

it("gives a shared name to the better known title and labels the other", () => {
  const titles = titlesOf(mergeOptions([
    { title: "Titanic", type: "Movie", year: 1997 },
    { title: "Titanic", type: "TV", year: 1996 },
    { title: "The Office", type: "Movie", year: 1999 },
  ]));
  expect(titles).toEqual(expect.arrayContaining(["Titanic", "Titanic (1996 TV show)", "The Office", "The Office (1999 movie)"]));
});

it("leaves no unlabeled name in the real list that could be mistaken for a sample anime", () => {
  const rows: Array<[string, string, number | null]> = JSON.parse(readFileSync("public/data/favorites.json", "utf8"));
  const options = mergeOptions(rows.map(([title, type, year]) => ({ title, type, year })));
  const samples = new Set(TITLES.map(({ title }) => nameKey(title)));
  expect(options.filter(({ title, type }) => type !== "Anime" && samples.has(nameKey(title)))).toEqual([]);
  expect(options.length).toBeGreaterThan(7000);
});
