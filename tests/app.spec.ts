import { expect, test, type Page } from "@playwright/test";

const FAVORITES = ["Breaking Bad", "Severance", "Dark"];

async function addFavorites(page: Page, favorites = FAVORITES) {
  const input = page.getByRole("combobox", { name: "Your favorites" });
  for (const favorite of favorites) {
    await input.fill(favorite);
    await input.press("Enter");
    await expect(page.getByRole("button", { name: `Remove ${favorite}` })).toBeVisible();
  }
}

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
  await expect(page.getByRole("dialog", { name: "Locked in" }).getByRole("status")).toContainText("You got");
  await page.getByRole("button", { name: "Print my receipt" }).click();

  const receipt = page.getByRole("dialog", { name: "Ani-Buster" });
  await expect(receipt.getByText("Watching this one")).toHaveCount(1);
  await expect(receipt.getByText(/^Picked from \d+ titles on your wall$/)).toBeVisible();
  await receipt.getByRole("button", { name: "New card" }).click();
  await expect(page.getByRole("heading", { name: "Membership card" })).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe("in the store", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test.beforeEach(({ page }) => openStore(page));

  test("shows the main info first and scrolls the back of the case for more", async ({ page }) => {
    await pickCases(page).first().click();
    const back = page.getByRole("region", { name: "Back of the case" });
    await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
    await expect(back.getByText("Where to watch (made up)")).toBeInViewport();
    await expect(back.getByText("Content warnings")).not.toBeInViewport();

    await back.focus();
    await back.press("End");
    await expect(back.getByText("Content warnings")).toBeInViewport();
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

  test("fresh pull restocks the wall and keeps the picks", async ({ page }) => {
    const picks = await pickNames(page);
    const covers = page.getByRole("button", { name: /Pull off the wall\.$/ });
    const firstCover = await covers.first().getAttribute("aria-label");
    await page.getByRole("button", { name: /^Fresh pull/ }).click();
    await expect(covers.first()).not.toHaveAttribute("aria-label", firstCover ?? "");
    expect(await pickNames(page)).toEqual(picks);
  });
});
