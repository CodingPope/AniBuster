import { describe, expect, it } from "vitest";
import { getTitle, TITLES } from "@/lib/catalog";
import { contrastRatio, paletteFor } from "@/lib/design/palette";
import { formatEpisodes, formatLength, lengthLabel, whereToStart } from "./describe";

describe("catalog", () => {
  it("has a unique id for every title", () => {
    expect(new Set(TITLES.map(({ id }) => id)).size).toBe(TITLES.length);
    expect(new Set(TITLES.map(({ anilistId }) => anilistId)).size).toBe(TITLES.length);
  });

  it("describes length in plain words", () => {
    const film = getTitle("your-name");
    expect([formatEpisodes(film), formatLength(film), lengthLabel(film)]).toEqual(["Movie", "1 hr 46 min", "Movie, 1 hr 46 min"]);
    const series = getTitle("barakamon");
    expect([formatLength(series), lengthLabel(series)]).toEqual(["About 4.5 hours, 23 min each", "12 episodes, 23 min each"]);
    expect(lengthLabel({ ...series, episodesLabel: "12 episodes, then sequels" })).toBe("12 episodes, 23 min each");
    expect(lengthLabel(getTitle("one-piece"))).toBe("1,100+ episodes, 24 min each");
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
