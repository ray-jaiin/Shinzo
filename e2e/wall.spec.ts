import {test,expect} from "@playwright/test";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {existsSync} from "node:fs";
const file=resolve("AfterHours-Wall.html");
test("Closed Wall excludes student data and test mode",async({page,request})=>{
 await page.goto("/wall?practice=1");await expect(page.locator(".w-test,.wall")).toHaveCount(0);
 for(const path of ["/api/wall","/api/wall?post=bad&media=image"]){
  expect((await request.get(path)).status()).toBe(403);
  expect((await request.post(path)).status()).toBe(403);
 }
});
test.describe("Offline Wall",()=>{
 test.skip(!existsSync(file),"Run node review/build-wall.cjs");
 for(const width of [320,375,390,430,768,1440]){
  test("Voting, filters, threads and posting at "+width,async({page})=>{
   const net:string[]=[];page.on("request",r=>{if(/^http/.test(r.url()))net.push(r.url())});
   const btn=(name:string)=>page.getByRole("button",{name,exact:true});
   await page.setViewportSize({width,height:width===320?568:844});
   await page.goto(pathToFileURL(file).href);
   const fit=async()=>expect(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll("main,nav a,dialog[open],.w-post")].every(x=>x.scrollWidth<=x.clientWidth+1))).toBe(true);
   const score=page.locator(".w-votes strong").first();
   await expect(score).toHaveText("128");await btn("Upvote").first().click();await expect(score).toHaveText("129");
   await btn("Downvote").first().click();await expect(score).toHaveText("127");
   await btn("Downvote").first().click();await expect(score).toHaveText("128");await fit();
   await btn("New").click();
   await page.evaluate(()=>document.fonts.ready.then(()=>true));
   await page.waitForTimeout(80);
   const position=()=>page.locator("main").evaluate(el=>Math.round(el.scrollTop));
   await page.locator("main").evaluate(el=>el.scrollTop=175);
   await page.locator(".w-body").nth(1).click();
   const prior=await page.evaluate(()=>history.state.wallY);
   expect(prior).toBeGreaterThan(0);await btn("Back").click();
   await expect(btn("New")).toHaveAttribute("aria-pressed","true");
   await expect.poll(position).toBe(Math.round(prior));
   await btn("Polls").click();await page.getByText("Cold coffee after 5",{exact:true}).click();
   await expect(page.getByText("101 votes")).toBeVisible();await page.locator(".w-body").first().click();await btn("Back").click();
   await expect(btn("Polls")).toHaveAttribute("aria-pressed","true");
   await btn("Trending").click();await btn("3 replies").click();
   await btn("Reply").first().click();await page.getByLabel("Reply text").fill("Thank you!");
   await btn("Send reply").click();await expect(page.locator(".w-nested").getByText("Thank you!")).toBeVisible();
   await page.getByLabel("Reply order").selectOption("New");await fit();await page.goBack();
   await btn("New post").click();await expect(btn("Post")).toBeDisabled();await page.getByLabel("Post text").fill("Study break?");
   await btn("Poll").click();await page.getByLabel("Option 1").fill("Coffee");await page.getByLabel("Option 2").fill("coffee");
   await expect(btn("Post")).toBeDisabled();await page.getByLabel("Option 2").fill("Tea");await fit();
   await btn("Close").click();await btn("Keep editing").click();await btn("Post").click();await expect(btn("New")).toHaveAttribute("aria-pressed","true");
   await expect(btn("Upvote").first()).toBeDisabled();
   await btn("Use Aarav").click();await btn("New").click();await page.getByText("Tea",{exact:true}).click();
   await expect(page.locator(".w-poll").first()).toContainText("100%");await fit();
   await btn("Use Kiran").click();await btn("New").click();await btn("Options for Kiran Shah").first().click();
   await btn("Delete post").click();await btn("Confirm deletion").click();await expect(btn("Study break?")).toHaveCount(0);
   expect(net).toEqual([]);
  });
 }
 test("Review a photo, report, block and reset",async({page})=>{
  const btn=(name:string)=>page.getByRole("button",{name,exact:true});
  await page.goto(pathToFileURL(file).href);await btn("View image").first().click();
  await expect.poll(()=>page.locator(".w-large").evaluate(x=>(x as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await btn("Close").click();await btn("Options for Aarav Mehta").first().click();await btn("Report").click();
  await page.getByLabel("Reason").selectOption("Spam or scam");await btn("Submit report").click();
  await expect(page.getByText("Test report only. Nothing was sent.")).toBeVisible();
  await btn("Options for Aarav Mehta").first().click();await btn("Block author").click();await btn("Confirm block").click();
  await expect(btn("Options for Aarav Mehta")).toHaveCount(0);await btn("Reset").click();await expect(btn("3 replies")).toBeVisible();
 });
});
