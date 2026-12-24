import {test,expect} from "@playwright/test";
import {resolve} from "node:path";
import {existsSync} from "node:fs";
import {pathToFileURL} from "node:url";
const file=resolve("AfterHours-Admin.html");
test("Closed production has neither a dashboard nor a preview bypass", async({page,request})=>{
 await page.goto("/admin?practice=1");
 await expect(page.locator(".ad,.ac-test")).toHaveCount(0);
 await expect(page).toHaveURL(/\/profile$/);
 for(const op of ["overview","photo","lookup","approve","ban","create"])
  expect((await request.post("/api/admin",{data:{op}})).status()).toBe(403);
});
test.describe("Fictional dashboard",()=>{
 test.skip(!existsSync(file),"Run node review/build-admin.cjs");
 for(const width of [320,390,430,768,1440]){
  test("Private review at "+width,async({page})=>{
   await page.setViewportSize({width,height:width===320?568:844});
   const net:string[]=[];page.on("request",r=>{if(/^http/.test(r.url()))net.push(r.url())});
   const fit=async()=>expect(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll("main,.ad-row,dialog[open],.ad-entry,.ad-metrics")].every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
   const btn=(name:string)=>page.getByRole("button",{name,exact:true});
   await page.goto(pathToFileURL(file).href);
   await page.getByText("Dating approvals").waitFor();await fit();
   await page.getByText("Dating approvals").click();await page.locator(".ad-row").first().click();
   await expect(btn("Approve profile")).toBeDisabled();
   for(const [i,name] of ["Open photo 1","Photo 2","Photo 3"].entries()){
    await btn(name).click();await expect(page.locator(".ad-photos span")).toHaveCount(i+1);
   }
   await fit();
   await btn("Close").click();await btn("Approve profile").click();
   await fit();await expect(btn("Confirm · Approve profile")).toBeDisabled();
   await page.getByRole("checkbox").check();await btn("Confirm · Approve profile").click();
   await expect(page.locator(".ad-row")).toHaveCount(2);
   await page.locator(".ad-row").first().click();await btn("Request changes").click();
   await expect(btn("Confirm · Request changes")).toBeDisabled();await page.locator("textarea").fill("Please replace the second photo.");
   await btn("Confirm · Request changes").click();await expect(page.locator(".ad-row")).toHaveCount(1);
   await btn("Back").click();await page.getByText("Reports & appeals").click();
   await page.getByText("Unwanted contact").click();await btn("Assign to me").click();
   await btn("Review item").click();await expect(page.locator("blockquote")).toContainText("answering");await fit();
   await page.locator("dialog select").selectOption("dismiss");await page.locator("textarea").fill("Insufficient evidence");await btn("Confirm · Dismiss report").click();
   await btn("Back").click();await expect(page.locator(".ad-row").nth(1).locator("b")).toHaveText("5");
   await page.locator(".ad-row").filter({hasText:"Accounts"}).click();
   await page.getByLabel("Search by name").fill("Aarav");await btn("Search").click();await btn("Suspend 7 days").click();
   await page.locator("textarea").fill("Repeated community violations");await fit();await btn("Confirm · Suspend for 7 days").click();
   await btn("Restore access").click();await page.locator("textarea").fill("Action reversed");await btn("Confirm · Restore access").click();
   await btn("Suspend 7 days").waitFor();await btn("Back").click();
   await page.getByText("Societies",{exact:true}).click();await btn("+ New society").click();
   await page.getByLabel("Society name").fill("Table Tennis Club");await btn("Create").click();
   const first=page.locator(".ad-entry").first();
   await first.getByText("Add representative").click();await page.getByLabel("Search by name").fill("Aarav");
   await btn("Search").click();await btn("Assign").click();await fit();await page.getByRole("checkbox").check();
   await btn("Confirm · Assign representative").click();await first.getByText("Enable").click();await page.getByRole("checkbox").check();await btn("Confirm · Enable publishing").click();
   await first.getByText("Pause").click();await btn("Confirm · Pause publishing").click();
   await first.getByText("Remove").click();await btn("Confirm · Remove representative").click();
   await expect(first).toContainText("No representatives");await fit();
   await btn("Back").click();await page.getByText("My activity").click();await page.getByText("Removed representative").waitFor();
   await btn("Reset").click();await expect(page.locator(".ad-row").first().locator("b")).toHaveText("3");
   expect(net).toEqual([]);
  });
 }
});
