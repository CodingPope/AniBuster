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
