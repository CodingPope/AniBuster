import { expect, test } from "@playwright/test";

test("serves the existing Ani-Buster experience inside the Next app", async ({
  page,
}) => {
  await page.goto("/");
  const prototype = page.frameLocator('iframe[title="Ani-Buster prototype"]');
  await expect(
    prototype.getByRole("heading", { name: "What are we watching tonight?" }),
  ).toBeVisible();
  await expect(
    prototype.getByRole("button", { name: "Find my three" }),
  ).toBeVisible();
});
