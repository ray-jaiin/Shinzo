import { test, expect } from "@playwright/test";

for (const width of [320, 768, 1440]) {
  test("live server check at " + width, async ({page}) => {
    await page.setViewportSize({width, height: 740});
    await page.goto("/");
    await expect(page.getByRole("status")).toContainText("Server online");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const previous = await page.getByRole("status").innerText();
    await page.waitForTimeout(1100); // Display precision is one second.
    const response = page.waitForResponse("**/api/health");
    // The final section shortcut precedes the diagnostic.
    await page.locator(".directory a").last().focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button")).toBeFocused();
    await page.keyboard.press("Enter");
    expect((await response).headers()["cache-control"]).toContain("no-store");
    await expect(page.getByRole("status")).toContainText("Server online");
    await expect(page.getByRole("status")).not.toHaveText(previous);
  });
}

test("failure can be retried against the live server", async ({page}) => {
  await page.route("**/api/health", route => route.abort(), { times: 1 });
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("Check failed");
  await page.getByRole("button").click();
  await expect(page.getByRole("status")).toContainText("Server online");
});

test("loading disables duplicate requests", async ({page}) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/health", async route => { await gate; await route.continue(); });
  await page.goto("/", {waitUntil: "domcontentloaded"});
  await expect(page.getByRole("status")).toContainText("Checking");
  await expect(page.getByRole("button")).toBeDisabled();
  release();
  await expect(page.getByRole("status")).toContainText("Server online");
});
