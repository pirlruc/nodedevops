import { expect, test } from "@playwright/test";

test("the counter goes up and does not go below zero", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Hello from the API")).toBeVisible();
  await page.getByRole("button", { name: "Up" }).click();
  await expect(page.locator("#count")).toHaveText("1");
  await page.getByRole("button", { name: "Down" }).click();
  await page.getByRole("button", { name: "Down" }).click();
  await expect(page.locator("#count")).toHaveText("0");
});
