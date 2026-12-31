import { expect, test, type Page } from "@playwright/test";
import { CandidatesRequestSchema, PicksRequestSchema } from "@/lib/recommendations/schema";

const SEARCH_ID = "7f0c3b52-3b0e-4c5e-9d57-0c1f6f1f7a10";
const FAVORITES = ["Breaking Bad", "Severance", "Dark"];

async function addFavorites(page: Page, favorites = FAVORITES) {
  const input = page.getByRole("combobox", { name: "Your favorites" });
  for (const favorite of favorites) {
    await input.fill(favorite);
    await input.press("Enter");
    await expect(page.getByRole("button", { name: `Remove ${favorite}` })).toBeVisible();
  }
}

const COVER_IMAGES = "https://s4.anilist.co/**";
const FAKE_COVER = '<svg xmlns="http://www.w3.org/2000/svg" width="460" height="650"><rect width="460" height="650" fill="teal"/></svg>';

// Keeps the tests from downloading real images or paying for AI. An empty answer makes
// the store fall back to theme matching.
test.beforeEach(async ({ page }) => {
  await page.route(COVER_IMAGES, (route) => route.fulfill({ contentType: "image/svg+xml", body: FAKE_COVER }));
  await page.route("/api/**", (route) => route.fulfill({ json: {} }));
});

/** Fills in the card and waits for all three picks. */
async function openStore(page: Page) {
  await page.goto("/");
  await addFavorites(page);
  await page.getByRole("button", { name: "Find my three" }).click();
  await expect(page.getByRole("heading", { name: "Your three picks" })).toBeVisible({ timeout: 20_000 });
}

const pickCases = (page: Page) => page.getByRole("button", { name: /Open details\.$/ });
const pickNames = (page: Page) =>
  pickCases(page).evaluateAll((cases) => cases.map((item) => item.getAttribute("aria-label")));

test.describe("membership card", () => {
  test("asks for enough favorites and remembers the card", async ({ page }) => {
    await page.goto("/");
    await addFavorites(page, ["Breaking Bad", "A show nobody knows"]);
    await page.getByRole("button", { name: "Find my three" }).click();
    await expect(page.getByText("Add 1 more favorite so we have something to go on.")).toBeVisible();

    await page.reload();
    await expect(page.getByRole("button", { name: "Remove A show nobody knows" })).toBeVisible();
  });

  test("suggests titles you can pick with the keyboard", async ({ page }) => {
    await page.goto("/");
    const input = page.getByRole("combobox", { name: "Your favorites" });
    await input.fill("bre");
    await expect(page.getByRole("option").first()).toContainText("Breaking Bad");
    await input.press("ArrowDown");
    await input.press("Enter");
    await expect(page.getByRole("button", { name: "Remove Breaking Bad" })).toBeVisible();
    await expect(input).toBeFocused();
  });

  test("finds shows and movies despite typos", async ({ page }) => {
    await page.goto("/");
    const input = page.getByRole("combobox", { name: "Your favorites" });
    await input.fill("star trek");
    await expect(page.getByRole("option", { name: "Star Trek: The Next Generation" })).toBeVisible();
    await input.fill("intersteler");
    await page.getByRole("option", { name: "Interstellar" }).click();
    await expect(page.getByRole("button", { name: "Remove Interstellar" })).toBeVisible();
  });

  test("adds a match after the phone keyboard closes", async ({ page }) => {
    await page.goto("/");
    const input = page.getByRole("combobox", { name: "Your favorites" });
    await input.fill("zombie");
    const option = page.getByRole("option", { name: "Zombieland Movie, 2009" });
    await expect(option).toBeVisible();
    await input.blur();
    await option.click();
    await expect(page.getByRole("button", { name: "Remove Zombieland" })).toBeVisible();

    await input.fill("zombie");
    await page.getByRole("heading", { name: "Membership card" }).click();
    await expect(page.getByRole("listbox", { name: "Matches" })).toBeHidden();
  });

  test("allows two moods at most", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("checkbox", { name: "Dark" }).check();
    await page.getByRole("checkbox", { name: "Crime" }).check();
    await expect(page.getByRole("checkbox", { name: "Funny" })).toBeDisabled();
  });
});

test("goes from card to receipt with full animation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await openStore(page);
  await expect(pickCases(page)).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "Your three picks" })).toBeFocused();

  await pickCases(page).first().click();
  await page.getByRole("button", { name: "Watch this" }).click();
  const checkout = page.getByRole("dialog", { name: "Checkout" });
  await expect(checkout.getByRole("status")).toContainText("You got");
  await expect(checkout.locator("[class*=Cover_case]")).toHaveCount(3);

  // It prints by itself.
  const receipt = page.getByRole("dialog", { name: "Ani-Buster" });
  await expect(receipt.getByText("Watching this one")).toHaveCount(1);
  await expect(receipt.getByText(/^Picked from \d+ titles on your wall$/)).toBeVisible();
  await receipt.getByRole("button", { name: "New card" }).click();
  await expect(page.getByRole("heading", { name: "Membership card" })).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe("AI picks", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  const NEW_TITLE = {
    id: "anilist-1", anilistId: 1, title: "Brand New Show", year: 2020, isFilm: false, episodes: 12, minutesPerEpisode: 24,
    status: "unknown", fame: 3, beginnerFriendly: false, dubbed: null, art: "moon", themes: ["Dark"], warnings: [],
    blurb: "A show that is not in the samples.", staffLine: "AniList lists it under dark.",
    listing: {
      coverUrl: "https://s4.anilist.co/new.jpg",
      streaming: ["Netflix", "Hulu"].map((site) => ({ site, url: `https://${site}.example/` })),
      hasOtherStreaming: false,
    },
  };

  test("shows the AI's picks and reasons, chosen from the wall", async ({ page }) => {
    await page.route("/api/candidates", (route) =>
      route.fulfill({ json: { searchId: SEARCH_ID, ids: ["anilist-1", "monster", "death-note"], newTitles: [NEW_TITLE], understood: [] } }));
    await page.route("/api/recommendations", (route) => {
      const { searchId, wallIds } = PicksRequestSchema.parse(route.request().postDataJSON());
      expect(searchId).toBe(SEARCH_ID);
      expect(wallIds.slice(0, 3)).toEqual(["anilist-1", "monster", "death-note"]);
      const pick = (candidateId: string) => ({ candidateId, favorite: "Severance", reason: "Same quiet dread." });
      return route.fulfill({
        json: { safeBet: pick("death-note"), wildCard: pick("monster"), hiddenGem: pick("anilist-1") },
      });
    });
    await page.route("/api/streaming", (route) =>
      route.fulfill({
        json: {
          services: ["Netflix", "Tubi"], hasOthers: false,
          sourceUrl: "https://www.justwatch.com/us/tv-show/new",
        },
      }));
    await openStore(page);
    expect(await pickNames(page)).toEqual([
      "Safe bet: Death Note. Open details.",
      "Wild card: Monster. Open details.",
      "Hidden gem: Brand New Show. Open details.",
    ]);

    await pickCases(page).last().click();
    const back = page.getByRole("region", { name: "Back of the case" });
    await expect(back.getByText("Because you liked Severance")).toBeVisible();
    await expect(back.getByText("Same quiet dread.")).toBeVisible();

    // Netflix has a direct link from AniList. Tubi doesn't, and Hulu isn't available in the US.
    await expect(back.getByRole("link", { name: "Netflix" })).toHaveAttribute("href", "https://Netflix.example/");
    await expect(back.getByRole("img", { name: "Tubi" })).toBeVisible();
    await expect(back.getByRole("link", { name: "Hulu" })).toHaveCount(0);
  });

  test("says when a pick isn't streaming", async ({ page }) => {
    await page.route("/api/candidates", (route) =>
      route.fulfill({
        json: {
          searchId: SEARCH_ID, ids: ["anilist-1", "monster", "death-note"],
          newTitles: [{ ...NEW_TITLE, listing: { ...NEW_TITLE.listing, streaming: [] } }],
          understood: [],
        },
      }));
    await page.route("/api/recommendations", (route) => {
      const pick = (candidateId: string) => ({ candidateId, favorite: "Severance", reason: "Same quiet dread." });
      return route.fulfill({
        json: { safeBet: pick("anilist-1"), wildCard: pick("monster"), hiddenGem: pick("death-note") },
      });
    });
    await page.route("/api/streaming", (route) =>
      route.fulfill({ json: { services: [], hasOthers: false, sourceUrl: "https://www.justwatch.com/us/tv-show/new" } }));
    await openStore(page);
    await pickCases(page).first().click();
    await expect(page.getByText("Not currently streaming")).toBeVisible();
  });

  test("fixes misspelled favorites and says which ones it didn't recognize", async ({ page }) => {
    await page.route("/api/candidates", (route) =>
      route.fulfill({
        json: {
          searchId: SEARCH_ID, ids: ["monster", "death-note", "odd-taxi"], newTitles: [],
          understood: [
            { typed: "braking bad", title: "Breaking Bad", themes: ["Crime"] },
            { typed: "asdfgh", title: null, themes: [] },
          ],
        },
      }));
    await page.goto("/");
    await addFavorites(page, ["braking bad", "asdfgh", "Dark"]);
    await page.getByRole("button", { name: "Find my three" }).click();
    await expect(page.getByRole("main").getByText(/We didn't recognize asdfgh\./)).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: "Your card" }).click();
    await expect(page.getByRole("button", { name: "Remove Breaking Bad" })).toBeVisible();
  });

  test("doesn't base reasons on favorites nobody recognizes", async ({ page }) => {
    const favorites = ["asdfgh", "qwerty", "zxcvbn"];
    await page.route("/api/candidates", (route) =>
      route.fulfill({
        json: {
          searchId: null, ids: ["monster", "death-note", "odd-taxi"], newTitles: [],
          understood: favorites.map((typed) => ({ typed, title: null, themes: [] })),
        },
      }));
    await page.goto("/");
    await addFavorites(page, favorites);
    await page.getByRole("button", { name: "Find my three" }).click();
    await expect(page.getByRole("main").getByText(/We went by the rest of your card/)).toBeVisible({ timeout: 20_000 });
    await pickCases(page).first().click();
    await expect(page.getByRole("dialog").getByText(/asdfgh|qwerty|zxcvbn/)).toHaveCount(0);
  });

  test("credits the AI for the wall when only its picks fail", async ({ page }) => {
    await page.route("/api/candidates", (route) =>
      route.fulfill({ json: { searchId: SEARCH_ID, ids: ["monster", "death-note", "odd-taxi"], newTitles: [], understood: [] } }));
    await openStore(page);
    await expect(pickCases(page)).toHaveCount(3);
    await pickCases(page).first().click();
    await page.getByRole("button", { name: "Watch this" }).click();
    await page.getByText(/^Picked from/).click();
    await expect(page.getByText(/AI suggested titles for your card.*Theme and story matching chose all of your picks/)).toBeVisible();
  });

  test("shows a loader until the picks arrive", async ({ page }) => {
    let answer = () => {};
    const isAnswered = new Promise<void>((resolve) => (answer = resolve));
    await page.route("/api/candidates", async (route) => {
      await isAnswered;
      await route.fulfill({ json: {} });
    });
    await page.goto("/");
    await addFavorites(page);
    await page.getByRole("button", { name: "Find my three" }).click();
    const loader = page.locator("main [class*=TapeLoader] svg");
    await expect(loader).toBeInViewport();
    answer();
    await expect(pickCases(page)).toHaveCount(3, { timeout: 20_000 });
    await expect(loader).toBeHidden();
  });

  test("says so when the AI can't be reached", async ({ page }) => {
    await page.route("/api/candidates", (route) => route.fulfill({ status: 503, json: {} }));
    await openStore(page);
    await expect(pickCases(page)).toHaveCount(3);
    await expect(page.getByRole("main").getByText(/We couldn't reach the AI/)).toBeVisible();
  });

  test("says when more searches are available after the daily limit", async ({ page }) => {
    await page.route("/api/candidates", (route) =>
      route.fulfill({ status: 429, json: { dailyLimitResetsAt: Date.UTC(2030, 0, 2) } }));
    await openStore(page);
    await expect(pickCases(page)).toHaveCount(3);
    await expect(page.getByRole("main").getByText(/used your 10 AI searches for the day.*You get more at \d+:00 [AP]M/)).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("limit.png") });
  });
});

test.describe("covers", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  // Needs a connection to AniList, because the server looks up the image addresses.
  test("shows official art on the picks", async ({ page }) => {
    await openStore(page);
    const images = pickCases(page).locator("img");
    await expect(images).toHaveCount(3);
    await expect.poll(() => images.evaluateAll((all) => all.every((img) => img instanceof HTMLImageElement && img.naturalWidth > 0))).toBe(true);
  });

  test("falls back to the drawn cover when images fail", async ({ page }) => {
    await page.route(COVER_IMAGES, (route) => route.abort());
    await openStore(page);
    await expect(pickCases(page).locator("svg")).toHaveCount(3);
    await expect(page.locator("main img")).toHaveCount(0);
  });
});

test("checks out from the shelf and shares a picture of the receipt", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      const image = data?.files?.[0];
      const { width, height } = image ? await createImageBitmap(image) : { width: 0, height: 0 };
      document.title = JSON.stringify({ type: image?.type, width, height, text: data?.text });
    };
  });
  await openStore(page);
  const checkOut = page.getByRole("button", { name: "Check out" });
  await checkOut.click();
  const receipt = page.getByRole("dialog", { name: "Ani-Buster" });
  await expect(receipt.getByRole("listitem")).toHaveCount(3);
  await expect(receipt.getByText("Watching this one")).toHaveCount(0);

  await receipt.getByRole("button", { name: "Share" }).click();
  await expect(receipt.getByText("Shared.")).toBeVisible();
  const shared = JSON.parse(await page.title());
  expect(shared).toMatchObject({ type: "image/png", width: 1080 });
  expect(shared.height).toBeGreaterThanOrEqual(1350);
  expect(shared.text).toContain("http://");

  const download = page.waitForEvent("download");
  await receipt.getByRole("button", { name: "Save image" }).click();
  await (await download).saveAs(test.info().outputPath("receipt.png"));

  // Without a share menu or a clipboard, the picture is saved instead.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "canShare", { value: undefined });
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  const fallback = page.waitForEvent("download");
  await receipt.getByRole("button", { name: "Share" }).click();
  expect((await fallback).suggestedFilename()).toBe("ani-buster-receipt.png");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(checkOut).toBeFocused();
});

test("has a picture for link previews", async ({ page, request }) => {
  await page.goto("/");
  const address = await page.locator('meta[property="og:image"]').getAttribute("content");
  const image = await request.get(new URL(address ?? "").pathname);
  expect(image.headers()["content-type"]).toBe("image/jpeg");
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
});

test("leaving during a swap brings back the picks from before it", async ({ page }) => {
  await openStore(page);
  const picks = await pickNames(page);
  await page.getByRole("button", { name: "Swap all three" }).click();
  await expect(pickCases(page)).not.toHaveCount(3);
  await page.getByRole("button", { name: "Your card" }).click();
  await page.getByRole("button", { name: "Back to my picks" }).click();
  await expect(pickCases(page)).toHaveCount(3);
  expect(await pickNames(page)).toEqual(picks);
  await expect(page.getByRole("main").getByText("Tap an anime to see what it's about.")).toBeVisible();
});

test("restocking changes the wall and keeps the picks", async ({ page }) => {
  // The sample titles for one length only just fill the desktop wall, so the AI has to bring more.
  const ids = ["monster", "haikyu", "one-piece", "attack-on-titan", "fruits-basket", "demon-slayer"];
  await page.route("/api/candidates", (route) => route.fulfill({ json: { searchId: SEARCH_ID, ids, newTitles: [], understood: [] } }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStore(page);
  const picks = await pickNames(page);
  const covers = page.getByRole("button", { name: /Pull off the wall\.$/ });
  const firstCover = await covers.first().getAttribute("aria-label");
  await page.getByRole("button", { name: /^Restock the wall/ }).click();
  await expect(covers.first()).not.toHaveAttribute("aria-label", firstCover ?? "");
  expect(await pickNames(page)).toEqual(picks);
});

test.describe("when the wall runs out", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  const MORE = {
    id: "anilist-2", anilistId: 2, title: "Found In The Back", year: 2020, isFilm: false, episodes: 24, minutesPerEpisode: 24,
    status: "unknown", fame: 3, beginnerFriendly: false, dubbed: null, art: "moon", themes: ["Dark"], warnings: [],
    blurb: "A show from the back room.", staffLine: "AniList lists it under dark.",
    listing: { coverUrl: "https://s4.anilist.co/more.jpg", streaming: [], hasOtherStreaming: false },
  };
  const covers = (page: Page) => page.getByRole("button", { name: /Pull off the wall\.$/ });
  const freshPull = (page: Page) => page.getByRole("button", { name: /^Restock the wall/ });

  test("restocking asks for titles that haven't been on it", async ({ page }) => {
    const stockedCounts: number[] = [];
    await page.route("/api/candidates", (route) => {
      const { stocked } = CandidatesRequestSchema.parse(route.request().postDataJSON());
      stockedCounts.push(stocked.length);
      return route.fulfill({ json: stocked.length ? { searchId: SEARCH_ID, ids: [MORE.id], newTitles: [MORE], understood: [] } : {} });
    });
    await openStore(page);
    const picks = await pickNames(page);
    // A phone's wall is smaller, so the samples can last for one more pull.
    await expect(async () => {
      await freshPull(page).click();
      await expect(page.getByRole("button", { name: "Found In The Back. Pull off the wall." })).toBeVisible({ timeout: 3000 });
    }).toPass();
    expect(stockedCounts[0]).toBe(0);
    expect(stockedCounts.at(-1)).toBeGreaterThan(10);
    expect(await pickNames(page)).toEqual(picks);
  });

  test("keeps the wall and says why when no more can be found", async ({ page }) => {
    await openStore(page);
    await expect(async () => {
      await freshPull(page).click();
      await expect(page.getByRole("main").getByText(/We couldn't reach the AI for more titles/)).toBeVisible({ timeout: 3000 });
    }).toPass();
    expect(await covers(page).count()).toBeGreaterThan(0);
  });
});

test("remembers a no on the next visit until it's removed from the card", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openStore(page);
  const title = ((await pickNames(page))[0] ?? "").replace(/^Safe bet: (.*)\. Open details\.$/, "$1");
  await pickCases(page).first().click();
  await page.getByRole("button", { name: "Swap it", exact: true }).click();
  await page.getByRole("button", { name: "Not for me" }).click();
  await expect(page.getByRole("main").getByText(/we won't suggest that again/)).toBeVisible();

  await page.reload();
  const request = page.waitForRequest("/api/candidates");
  await page.getByRole("button", { name: "Find my three" }).click();
  expect(CandidatesRequestSchema.parse((await request).postDataJSON()).taste).toMatchObject([{ title, verdict: "nope" }]);
  await expect(pickCases(page)).toHaveCount(3, { timeout: 20_000 });
  await expect(page.getByRole("button", { name: new RegExp(`(^|: )${title}\\. `) })).toHaveCount(0);

  await page.getByRole("button", { name: "Your card" }).click();
  await page.getByText("More options").click();
  const passedOn = page.getByRole("group", { name: "You passed on" });
  await page.screenshot({ path: test.info().outputPath("passed-on.png"), fullPage: true });
  await passedOn.getByRole("button", { name: `Remove ${title}` }).click();
  await expect(passedOn).toBeHidden();
});

test.describe("in the store", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test.beforeEach(({ page }) => openStore(page));

  test("shows the main info first and scrolls the back of the case for more", async ({ page }) => {
    await pickCases(page).first().click();
    const back = page.getByRole("region", { name: "Back of the case" });
    await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
    await expect(back.getByText(/^Where to watch/)).toBeInViewport();
    await expect(back.getByText("Content warnings")).not.toBeInViewport();

    await back.focus();
    await back.press("End");
    await expect(back.getByText("Content warnings")).toBeInViewport();
  });

  test("goes between the picks without closing the case", async ({ page }) => {
    const names = (await pickNames(page)).map((name) => name?.replace(/^[^:]+: (.*)\. Open details\.$/, "$1") ?? "");
    const isShown = (index: number) => expect(page.getByRole("dialog", { name: names[index], exact: true })).toBeVisible();
    await pickCases(page).first().click();
    await isShown(0);
    await page.getByRole("button", { name: "Next pick" }).click();
    await isShown(1);
    await page.keyboard.press("ArrowRight");
    await isShown(2);
    await page.keyboard.press("ArrowRight");
    await isShown(0);
    await page.getByRole("button", { name: "Previous pick" }).click();
    await isShown(2);
    await page.keyboard.press("Escape");
    await expect(pickCases(page).last()).toBeFocused();
  });

  test("escape closes the swap reasons first, then the case", async ({ page }) => {
    const firstCase = pickCases(page).first();
    await firstCase.click();
    await page.getByRole("button", { name: "Swap it", exact: true }).click();
    const reasons = page.getByRole("group", { name: "What's wrong with it?" });
    await expect(reasons.getByRole("button", { name: "Too long" })).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(reasons).toBeHidden();
    await expect(page.getByRole("dialog")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(firstCase).toBeFocused();
  });

  for (const reason of ["Too long", "Too dark", "Seen it", "Not for me"]) {
    test(`swaps only the rejected pick for "${reason}"`, async ({ page }) => {
      const [rejected, ...kept] = await pickNames(page);
      await pickCases(page).first().click();
      await page.getByRole("button", { name: "Swap it", exact: true }).click();
      await page.getByRole("button", { name: reason }).click();

      await expect.poll(async () => (await pickNames(page)).length).toBe(3);
      await expect(pickCases(page).first()).toBeFocused();
      const [replacement, ...others] = await pickNames(page);
      expect(replacement).not.toBe(rejected);
      expect(others).toEqual(kept);
    });
  }

  test("swaps all three", async ({ page }) => {
    const before = await pickNames(page);
    await page.getByRole("button", { name: "Swap all three" }).click();
    await expect.poll(async () => (await pickNames(page)).filter((name) => before.includes(name))).toEqual([]);
    await expect(pickCases(page)).toHaveCount(3);
  });

  test("puts a title from the wall on the shelf", async ({ page }) => {
    const cover = page.getByRole("button", { name: /Pull off the wall\.$/ }).first();
    const title = (await cover.getAttribute("aria-label"))?.replace(". Pull off the wall.", "") ?? "";
    await cover.click();
    await page.getByRole("dialog", { name: title }).getByRole("button").nth(2).click();
    await expect(page.getByRole("button", { name: `Your pull: ${title}. Open details.` })).toBeFocused();
  });

  test("goes to the card and back without losing the picks", async ({ page }) => {
    const picks = await pickNames(page);
    await page.getByRole("button", { name: "Your card" }).click();
    await page.getByRole("button", { name: "Back to my picks" }).click();
    await expect(page.getByRole("heading", { name: "Your three picks" })).toBeFocused();
    expect(await pickNames(page)).toEqual(picks);
    await page.getByRole("button", { name: "Swap all three" }).click();
    await expect.poll(async () => (await pickNames(page)).filter((name) => picks.includes(name))).toEqual([]);
  });

  test("follows an edited card after going back to the picks", async ({ page }) => {
    const picks = await pickNames(page);
    await page.getByRole("button", { name: "Your card" }).click();
    await page.getByRole("radio", { name: /Just a movie/ }).check();
    await page.getByRole("button", { name: "Back to my picks" }).click();
    expect(await pickNames(page)).toEqual(picks);
    await expect(page.getByRole("main").getByText(/The wall now follows your new card/)).toBeVisible();
    await page.getByRole("button", { name: "Swap all three" }).click();
    await expect.poll(async () => (await pickNames(page)).filter((name) => !picks.includes(name)).length).toBe(3);
    await expect(pickCases(page).getByText(/^Movie, /)).toHaveCount(3);
  });
});

test("swipes between the picks on a phone", async ({ page, hasTouch }) => {
  test.skip(!hasTouch, "Needs a touch screen");
  await openStore(page);
  const names = (await pickNames(page)).map((name) => name?.replace(/^[^:]+: (.*)\. Open details\.$/, "$1") ?? "");
  const isShown = (index: number) => expect(page.getByRole("dialog", { name: names[index], exact: true })).toBeVisible();
  // Real touches, so the browser decides between scrolling and swiping like it would on a phone.
  const touch = await page.context().newCDPSession(page);
  async function swipe(from: [number, number], to: [number, number]) {
    const at = (share: number) => [{ x: from[0] + (to[0] - from[0]) * share, y: from[1] + (to[1] - from[1]) * share }];
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
    for (let step = 1; step <= 8; step++) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(step / 8) });
      await page.waitForTimeout(16);
    }
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  }

  await pickCases(page).first().click();
  await isShown(0);
  await page.waitForTimeout(700); // the case flips up
  await swipe([320, 400], [80, 410]);
  await isShown(1);
  await page.waitForTimeout(400);
  await swipe([80, 400], [320, 390]);
  await isShown(0);
  await page.waitForTimeout(400);

  // Up and down still scrolls the print.
  const back = page.getByRole("region", { name: "Back of the case" });
  await swipe([200, 500], [190, 250]);
  await expect.poll(() => back.evaluate((print) => print.scrollTop)).toBeGreaterThan(0);
  await isShown(0);
});
