import { expect, it } from "vitest";
import { searchTitles } from "./titleSearch";

const options = ["Breaking Bad", "Severance", "Shōgun", "Star Trek: Picard", "Star Trek", "The Bear", "Bad Boys", "Bears", "Dark"].map(
  (title) => ({ title, type: "TV" }),
);
const search = (text: string) => searchTitles(options, text, 5).map(({ title }) => title);

it("puts exact and early matches first", () => {
  expect(search("star trek")).toEqual(["Star Trek", "Star Trek: Picard"]);
  expect(search("bear")[0]).toBe("Bears");
});

it("ignores accents and forgives typos", () => {
  expect(search("shogun")).toEqual(["Shōgun"]);
  expect(search("braking bad")).toEqual(["Breaking Bad"]);
  expect(search("severnece")).toEqual(["Severance"]);
  expect(search("sevreanc")).toEqual(["Severance"]);
});

it("doesn't guess at short or unrelated words", () => {
  expect(search("drk")).toEqual([]);
  expect(search("asdfgh")).toEqual([]);
});

it("finds titles typed without their spaces or hyphens", () => {
  const titles = ["No Country for Old Men", "12 Angry Men", "Men in Black", "X-Men", "X-Men: Apocalypse", "Spider-Man", "Star Wars"]
    .map((title) => ({ title, type: "Movie" }));
  const first = (text: string) => searchTitles(titles, text, 5)[0]?.title;
  expect(["xmen", "spiderman", "starwars"].map(first)).toEqual(["X-Men", "Spider-Man", "Star Wars"]);
});
