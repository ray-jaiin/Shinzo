import { expect, test } from "@playwright/test";

const sections = [["Rendezvous", "/dating"], ["Scene", "/events"], ["Wall", "/wall"]] as const;

for (const width of [320, 390, 430, 768, 1440]) {
  test("navigation, privacy and disclosures at " + width, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: width === 320 ? 568 : 820 });
    const unexpected: string[] = [];
    page.on("request", request => {
      if (request.method() !== "GET" || !request.url().startsWith("http://127.0.0.1:3198/"))
        unexpected.push(request.url());
    });
    await page.goto("/");
    const nav = page.getByRole("navigation", {name:"Campus"});
    await expect(nav.getByRole("link")).toHaveCount(4);
    for (const [name, path] of sections) {
      await nav.getByRole("link", {name}).click();
      await expect(page).toHaveURL(path);
      await expect(page.getByRole("heading", {level:1})).toContainText(name);
      await expect(nav.locator('[aria-current="page"]')).toHaveText(name);
      await expect(page.getByText("Registration closed")).toBeVisible();
      await expect(page.locator("input, textarea, form, [contenteditable]")).toHaveCount(0);
      const last = page.locator("summary").last();
      await last.focus();
      await page.keyboard.press("Enter");
      await expect(page.locator("details").last().locator("p")).toBeVisible();
      await page.keyboard.press("Space");
      await expect(page.locator("details").last().locator("p")).toBeHidden();
      await last.click();
      await page.getByRole("main").evaluate(el => el.scrollTo(0,el.scrollHeight));
      await expect(nav).toBeInViewport({ratio: 1});
      expect(await page.getByRole("main").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(await page.evaluate(() => document.querySelector("details:last-child")!.getBoundingClientRect().bottom
        <= document.querySelector("nav")!.getBoundingClientRect().top)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await page.getByRole("link",{name:"Profile"}).click();
    await expect(page).toHaveURL("/profile");
    await expect(page.locator("form, input")).toHaveCount(0);
    await expect(page.getByRole("link",{name:"Profile"})).toHaveAttribute("aria-current","page");
    await page.getByRole("link",{name:"AfterHours home"}).click();
    await expect(page.getByRole("status")).toContainText("Server online");
    expect(unexpected).toEqual([]);
  });
}

test("deep links, browser history and reload preserve active section", async ({page}) => {
  await page.goto("/dating");
  const current = page.locator('nav [aria-current="page"]');
  await expect(current).toHaveText("Rendezvous");
  await page.getByRole("link",{name:"Scene"}).focus();
  await page.keyboard.press("Enter");
  await expect(current).toHaveText("Scene");
  await page.reload();
  await expect(current).toHaveText("Scene");
  await page.goBack();
  await expect(current).toHaveText("Rendezvous");
  await page.goForward();
  await expect(current).toHaveText("Scene");
});

test("short desktop keeps the live status above navigation", async ({page}) => {
  await page.setViewportSize({width:1280, height:750});
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("Server online");
  await expect(page.getByRole("status")).toBeInViewport({ratio:1});
  expect(await page.evaluate(() => document.querySelector("main")!.getBoundingClientRect().bottom
    <= document.querySelector("nav")!.getBoundingClientRect().top)).toBe(true);
});

test("every section and profile supports direct entry and refresh", async ({page}) => {
  test.setTimeout(120000);
  for (const [name, path] of [...sections, ["Profile", "/profile"]]) {
    await page.goto(path);
    for (const reload of [false,true]) {
      if (reload) await page.reload();
      await expect(page.getByRole("heading",{level:1})).toHaveText(path==="/profile"?"My profile":name);
      await expect(page.locator('a[aria-current="page"]')).toHaveAccessibleName(name);
      await expect(page).toHaveURL(path);
    }
  }
});

test("homepage shortcuts, icon and keyboard focus", async ({page}) => {
  await page.goto("/");
  await expect(page.locator('link[rel="icon"][href="/ah2/brand/symbol.svg"]')).toHaveCount(1);
  expect((await page.request.get("/ah2/brand/symbol.svg")).ok()).toBe(true);
  const logo = page.getByRole("link",{name:"AfterHours home"});
  await page.keyboard.press("Tab");
  await expect(logo).toBeFocused();
  await expect(logo).toHaveCSS("outline-style","solid");
  for (const [name,path] of sections) {
    await page.getByRole("main").getByRole("link",{name:new RegExp(name)}).click();
    await expect(page).toHaveURL(path);
    await logo.click();
    await expect(page).toHaveURL("/");
  }
});
