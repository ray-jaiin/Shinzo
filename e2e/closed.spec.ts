import { test,expect } from "@playwright/test";
test("default mode has no open registration or private routes",async({page,request})=>{
  for (const path of ["/access","/account"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/profile");
    await expect(page.locator("input,form")).toHaveCount(0);
  }
  for (const path of ["/api/auth","/api/profile","/api/photo","/api/rendezvous","/api/rendezvous?slot=1"]) {
    expect((await request.post(path)).ok()).toBe(false);
    expect((await request.get(path)).ok()).toBe(false);
  }
});
test("A practice query does not unlock closed production Rendezvous",async({page})=>{
  await page.goto("/dating?practice=1");
  await expect(page.getByText("Fictional test")).toHaveCount(0);
  await expect(page.locator(".rv-practice,.rv-card")).toHaveCount(0);
});
