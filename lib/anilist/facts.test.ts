import { describe, expect, it } from "vitest";
import { cleanDescription, toAnimeTitle, type Media } from "./facts";

const media: Media = {
  id: 99088, isAdult: false, format: "ONA", status: "FINISHED", source: "MANGA", episodes: 8, duration: 60,
  popularity: 111_048, genres: ["Mystery", "Sci-Fi"], title: { english: "PLUTO", romaji: "PLUTO" },
  startDate: { year: 2023 }, coverImage: { extraLarge: "https://example.com/pluto.jpg" },
  description: "A murder occurs.<br><br>(Source: Netflix)",
  tags: [
    { name: "Crime", rank: 83, isMediaSpoiler: false },
    { name: "War", rank: 81, isMediaSpoiler: true },
    { name: "Suicide", rank: 20, isMediaSpoiler: true },
  ],
  externalLinks: [], nextAiringEpisode: null, relations: { edges: [] },
  characters: { edges: [{ voiceActors: [{}] }] },
};
const related = (relationType: string, type: string, format: string, status: string): Pick<Media, "relations"> => ({
  relations: { edges: [{ relationType, node: { type, format, status } }] },
});
const statusOf = (changes: Partial<Media>) => toAnimeTitle({ ...media, ...changes })?.status;

describe("toAnimeTitle", () => {
  it("uses AniList's facts, hiding spoiler themes but never warnings", () => {
    expect(toAnimeTitle(media)).toMatchObject({
      id: "anilist-99088", title: "PLUTO", episodes: 8, fame: 2, dubbed: true, blurb: "A murder occurs.",
      themes: ["Crime", "Mystery", "Sci-fi"], warnings: ["Self-harm or suicide"],
    });
  });

  it("only calls a story complete when the data shows it", () => {
    expect(statusOf({})).toBe("unknown");
    expect(statusOf({ source: "ORIGINAL" })).toBe("complete");
    expect(statusOf({ source: "ORIGINAL", ...related("SEQUEL", "ANIME", "TV", "FINISHED") })).toBe("unknown");
    expect(statusOf(related("SEQUEL", "ANIME", "TV", "NOT_YET_RELEASED"))).toBe("ongoing");
    expect(statusOf(related("SOURCE", "MANGA", "MANGA", "RELEASING"))).toBe("unfinished");
  });

  it("doesn't claim there is no dub", () => {
    expect(toAnimeTitle({ ...media, characters: { edges: [] } })?.dubbed).toBeNull();
  });

  it("drops adult titles, later seasons and entries with missing facts", () => {
    expect(toAnimeTitle({ ...media, isAdult: true })).toBeUndefined();
    expect(toAnimeTitle({ ...media, ...related("PREQUEL", "ANIME", "TV", "FINISHED") })).toBeUndefined();
    expect(toAnimeTitle({ ...media, duration: null })).toBeUndefined();
  });
});

it("cleans descriptions and cuts them at a sentence", () => {
  expect(cleanDescription("One <i>fine</i> day—again. ~!He dies.!~")).toBe("One fine day, again.");
  expect(cleanDescription(`Short start. ${"word ".repeat(100)}`)).toBe("Short start.");
});
