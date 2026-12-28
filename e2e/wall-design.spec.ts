import {test,expect} from "@playwright/test";
import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const demo=resolve("AfterHours-Wall.html");

test.describe("Wall A in the private, disconnected review",()=>{
 test.skip(!existsSync(demo),"Run node review/build-wall.cjs");
 test.use({viewport:{width:390,height:660},hasTouch:true});
 test("A saved item belongs to one practice account. Search and filters intersect.",async({page})=>{
   await page.goto(pathToFileURL(demo).href);
   const button=(name:string)=>page.getByRole("button",{name,exact:true}).first();
   await button("Save post").click();
   await button("Filter Wall").click();await button("Saved").click();await button("Apply").click();
   await expect(page.locator(".wa-post")).toHaveCount(1);
   await button("Search Wall").click();await page.getByRole("searchbox").fill("No match in this test");
   await button("Search").click();
   await expect(page.locator(".wa-post")).toHaveCount(0);
   await page.locator(".wa-query button").click();
   await expect(button("Save post")).toHaveAttribute("aria-pressed","true");
   await button("Use Aarav").click();
   await expect(button("Save post")).toHaveAttribute("aria-pressed","false");
   await button("Filter Wall").click();await button("Saved").click();await button("Apply").click();
   await expect(page.locator(".wa-post")).toHaveCount(0);
 });
 test("Only the logo row leaves. Thread navigation never inherits its transform.",async({page})=>{
   await page.goto(pathToFileURL(demo).href);
   const tab=page.locator(".wa-tabs");
   const offset=()=>tab.evaluate(el=>Math.round(el.getBoundingClientRect().top-document.querySelector("aside")!.getBoundingClientRect().bottom));
   const scroll=(n:number)=>page.locator("main").evaluate((e,n)=>e.scrollTop=n,n);
   await expect.poll(offset).toBe(52);
   await scroll(180);await expect.poll(offset).toBe(0);
   await scroll(95);await expect.poll(offset).toBe(52);
   await scroll(175);await expect.poll(offset).toBe(0);
   await page.locator(".wa-body").nth(1).click();await page.getByRole("button",{name:"Back",exact:true}).click();
   await expect(page.locator(".wa-post").first()).toBeAttached();
   await page.emulateMedia({reducedMotion:"reduce"});await scroll(240);
   await expect.poll(offset).toBe(52);
 });
});
