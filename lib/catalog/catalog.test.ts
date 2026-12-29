import { describe, expect, it } from "vitest";
import { getTitle, TITLES } from "@/lib/catalog";
import { contrastRatio, paletteFor } from "@/lib/design/palette";
import { commitmentLabel, formatEpisodes, formatHours, whereToStart } from "./describe";

describe("catalog", () => {
  it("has a unique id for every title", () => {
    expect(new Set(TITLES.map(({ id }) => id)).size).toBe(TITLES.length);
    expect(new Set(TITLES.map(({ anilistId }) => anilistId)).size).toBe(TITLES.length);
  });

  it("describes length in plain words", () => {
    const film = getTitle("your-name");
    expect([formatEpisodes(film), formatHours(film), commitmentLabel(film)]).toEqual(["Film", "About 2 hours", "One night"]);
    expect(whereToStart(film)).toBe("It's a single film. Just press play.");
    expect(formatEpisodes(getTitle("one-piece"))).toBe("1,100+ episodes");
  });

  it("prints every title in a color that stands out from its cover", () => {
    for (const { id } of TITLES) {
      const { background, text } = paletteFor(id);
      expect(contrastRatio(background, text)).toBeGreaterThanOrEqual(3); // WCAG AA for large text
    }
  });
});
