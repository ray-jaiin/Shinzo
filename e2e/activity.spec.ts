import {test,expect} from "@playwright/test";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {existsSync} from "node:fs";
const file=resolve("AfterHours-Activity.html");
test("Notifications and moderation are unavailable to closed visitors",async({page,request})=>{
 await page.goto("/activity?practice=1");await expect(page.locator(".activity,.ac-test,.ac-bell")).toHaveCount(0);
 expect((await request.get("/api/activity?case=invalid")).status()).toBe(403);
 for(const op of ["read","queue","claim","resolve","evidence","seen","message"]){
  expect((await request.post("/api/activity",{data:{op}})).status()).toBe(403);
 }
});
test.describe("Private notifications review",()=>{
 test.skip(!existsSync(file),"Run node review/build-activity.cjs first");
 for(const width of [320,375,390,430,768,1440]){
  test("Read status, review and appeal at "+width,async({page})=>{
   const net:string[]=[];page.on("request",r=>{if(/^http/.test(r.url()))net.push(r.url())});
   const btn=(name:string)=>page.getByRole("button",{name,exact:true});
   await page.setViewportSize({width,height:width===320?568:844});
   await page.goto(pathToFileURL(file).href);
   const fit=async()=>expect(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll("main,nav a,dialog[open],.ac-row,.ac-line")].every(x=>x.scrollWidth<=x.clientWidth+1))).toBe(true);
   await btn("Unread · 3").click();await expect(page.locator(".ac-row")).toHaveCount(3);await fit();
   await page.locator(".ac-row").first().click();await btn("Done").click();await expect(page.locator(".ac-row")).toHaveCount(2);
   await btn("Mark all read").click();await expect(page.locator(".ac-row")).toHaveCount(0);
   await btn("Moderation").click();await page.getByLabel("Report category").selectOption("Message");await fit();
   await page.getByText("Unwanted contact").click();await expect(page.locator("blockquote")).toHaveCount(0);
   await btn("Assign to me").click();await btn("Review item").click();await expect(page.locator("blockquote")).toContainText("answering");
   await page.locator("dialog select").selectOption("suspend");await fit();
   await expect(btn("Confirm · Suspend for 7 days")).toBeDisabled();await page.locator("textarea").fill("Repeated unwanted contact");
   await btn("Confirm · Suspend for 7 days").click();await btn("Resolved").click();await expect(page.locator(".ac-row")).toHaveCount(1);
   await btn("Back").click();await btn("Help and safety").click();await btn("Appeal a decision").click();
   await page.locator("textarea").fill("Check again please");await btn("Send request").click();await expect(page.getByText("Awaiting review")).toBeVisible();
   await btn("Reset").click();await expect(btn("Unread · 3")).toBeVisible();expect(net).toEqual([]);
  });
 }
});
