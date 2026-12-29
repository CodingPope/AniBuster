import { expect, it } from "vitest";
import { streamingOn } from "./streaming";

const link = (site: string, url: string, type = "STREAMING", isDisabled = false) => ({ site, url, type, isDisabled });

it("lists each service once, best known first, over https", () => {
  expect(
    streamingOn([
      link("Hoopla", "https://hoopla.example/1"),
      link("Netflix", "https://netflix.example/1"),
      link("Netflix", "https://netflix.example/2"),
      link("Crunchyroll", "http://crunchyroll.example/1"),
      link("Max", "https://max.example/1"),
    ]).streaming,
  ).toEqual([
    { site: "Crunchyroll", url: "https://crunchyroll.example/1" },
    { site: "Netflix", url: "https://netflix.example/1" },
    { site: "HBO Max", url: "https://max.example/1" },
    { site: "Hoopla", url: "https://hoopla.example/1" },
  ]);
});

it("skips social links, dead links, sites for other countries and unsafe addresses", () => {
  expect(
    streamingOn([
      link("Twitter", "https://x.example", "SOCIAL"),
      link("Max", "https://max.example", "STREAMING", true),
      link("Hulu", "https://www.hulu.jp/monster"),
      link("Bilibili TV", "https://bilibili.example/1"),
      link("Netflix", "javascript:alert(1)"),
    ]),
  ).toEqual({ streaming: [], hasOtherStreaming: false });
});

it("notices services it has no name for", () => {
  expect(streamingOn([link("Midnight Pulp", "https://pulp.example/1")])).toEqual({ streaming: [], hasOtherStreaming: true });
});
