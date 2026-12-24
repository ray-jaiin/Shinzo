import {test,expect} from "@playwright/test";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {existsSync} from "node:fs";
const file=resolve("AfterHours-Scene.html");
test("Scene is closed by default, including direct links, covers and practice",async({page,request})=>{
 await page.goto("/events?practice=1");await expect(page.locator(".sc-test,.scene")).toHaveCount(0);
 for(const path of ["/api/scene","/api/scene?event=bad&cover=bad"]){
  expect((await request.get(path)).status()).toBe(403);
  expect((await request.post(path)).status()).toBe(403);
 }
});
test.describe("Scene fixture",()=>{
 test.skip(!existsSync(file),"Build the offline test with node review/build-scene.cjs");
 for(const width of [320,375,390,430,768,1440]){
  test("Scene responses, permissions and composer at "+width,async({page})=>{
   const net:string[]=[];page.on("request",r=>{if(/^http/.test(r.url()))net.push(r.url())});
   const btn=(name:string)=>page.getByRole("button",{name,exact:true});
   await page.setViewportSize({width,height:width===320?568:844});
   await page.goto(pathToFileURL(file).href);
   const fit=async()=>expect(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll("main,nav a,dialog[open],.sc-plan")].every(x=>x.scrollWidth<=x.clientWidth+1))).toBe(true);
   await btn("Yes · 12").click();await expect(btn("Yes · 13")).toHaveAttribute("aria-pressed","true");
   await btn("No · 3").click();await btn("No · 4").click();await expect(btn("Yes · 12")).toBeVisible();await fit();
   await btn("Golden hour photo walk").click();await expect(page.getByText("Meet at Gate 1")).toHaveCount(0);
   await btn("Yes · 0").click();await expect(page.getByText("Pending approval",{exact:true})).toBeVisible();
   await btn("Use Aarav").click();await btn("Golden hour photo walk").click();await fit();await btn("Approve").click();
   await btn("Use Kiran").click();await btn("My plans").click();await btn("Golden hour photo walk").click();
   await expect(page.getByText("Meet at Gate 1")).toBeVisible();await page.getByLabel("Comment",{exact:true}).fill("See you there");await btn("Post").click();
   await expect(page.getByText("See you there")).toBeVisible();await btn("Back").click();
   await expect(btn("My plans")).toHaveAttribute("aria-pressed","true");
   await btn("Create event").click();await fit();
   await page.getByLabel("Title",{exact:true}).fill("Late coffee");await btn("Tomorrow").click();await btn("6 pm").click();
   await page.getByLabel("Location",{exact:true}).fill("Canteen");await btn("Publish event").click();
   await btn("Edit event").click();await page.getByLabel("Title",{exact:true}).fill("Evening coffee");await btn("Save changes").click();
   await expect(page.getByText("Evening coffee",{exact:true})).toBeVisible();
   await btn("Cancel event").click();await btn("Confirm cancellation").click();await expect(page.getByText("Cancelled",{exact:true})).toBeVisible();
   await fit();expect(net).toEqual([]);
  });
 }
});
