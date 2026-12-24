import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });

test("mobile health and touch retry work without Next client scripts", async ({ page }) => {
  await page.route("**/_next/**", route =>
    route.request().resourceType() === "script" ? route.abort() : route.continue());
  await page.goto("/");
  const status = page.getByRole("status");
  await expect(status).toContainText("Server online");
  const button = page.getByRole("button", { name: "Check again" });
  const response = page.waitForResponse(new URL("/api/health", page.url()).href);
  await button.tap();
  expect((await response).status()).toBe(200);
  await expect(status).toContainText("Server online");
  expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test("mobile timeout unlocks retry and late responses are ignored", async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/health", async route => {
    await gate;
    await route.fulfill({ status: 503 }).catch(() => {});
  }, { times: 1 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("status")).toContainText("timed out");
  await page.getByRole("button", { name: "Check again" }).tap();
  await expect(page.getByRole("status")).toContainText("Server online");
  release();
  await expect(page.getByRole("status")).toContainText("Server online");
});
