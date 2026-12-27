import {test,expect,type Page} from "@playwright/test";
import {execFileSync} from "node:child_process";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const file=resolve("AfterHours-M15.html");

test("closed pilot does not open the owner campus",async({page})=>{
 await page.goto("/admin?view=campus");
 await expect(page).toHaveURL(/\/profile/);
 await expect(page.locator(".tc-bar")).toHaveCount(0);
});

test.describe("Owner test campus",()=>{
 test.beforeAll(()=>{
  execFileSync(process.execPath,["review/build-campus.cjs"]);
 });
 const button=(p:Page,name:string)=>p.getByRole("button",{name,exact:true});
 const tab=(p:Page,name:string)=>p.getByRole("link",{name,exact:true}).click();
 async function actor(p:Page,name:string){
  await p.locator(".tc-switch").click();
  await p.locator(".tc-row").filter({hasText:name}).click();
  await expect(p.locator(".tc-switch")).toContainText(name);
 }
 test.beforeEach(async({page})=>{
  page.on("pageerror",error=>{throw error});
  page.on("request",r=>{if(/^https?:/.test(r.url()))throw Error("Unexpected network request")});
  await page.goto(pathToFileURL(file).href);
  await expect(page.locator(".w-post").first()).toBeVisible();
 });
 for(const width of [320,390,768,1440]){
  test("four tabs and roster at "+width,async({page:p})=>{
   await p.setViewportSize({width,height:width===320?568:844});
   for(const [name,target] of [["Wall",".w-post"],["Scene",".sc-plan"],["Rendezvous",".rv-card"],["Profile",".tc-profile"]]){
    await tab(p,name);await expect(p.locator(target).first()).toBeVisible();
    await expect(p.locator(".dock:visible [aria-current]")).toHaveText(name);
    expect(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll("main,.tc-bar,nav a")].every(e=>e.scrollWidth<=e.clientWidth+1))).toBe(true);
   }
   await p.locator(".tc-switch").click();
   await expect(p.locator(".tc-row")).toHaveCount(14);
   await p.keyboard.press("Escape");await expect(p.locator(".tc-dialog")).toHaveCount(0);
  });
 }
 test("Wall thread, approval request and two-way notifications",async({page:p})=>{
  await p.locator("button.w-body").filter({hasText:"open mic"}).first().click();
  await p.getByLabel("Reply text").fill("I was there!");
  await button(p,"Send reply").click();
  await expect(p.getByText("I was there!")).toBeVisible();
  await tab(p,"Scene");
  const walk=p.getByRole("article",{name:"Golden hour photo walk"});
  await expect(walk).not.toContainText("Gate 1");
  await walk.getByRole("button",{name:/^Yes/}).click();
  await expect(walk).toContainText("Pending approval");
  await actor(p,"Mira");await p.locator(".tc-bell").click();
  await p.getByText(/requested entry/).click();
  await button(p,"Approve").click();await expect(button(p,"Approve")).toHaveCount(0);
  await p.locator(".tc-bell").click();await p.getByText(/replied to your post/).click();
  await expect(p.getByText("I was there!")).toBeVisible();
  await actor(p,"Arjun");await p.locator(".tc-bell").click();
  await p.getByText(/approved your request/).click();await expect(walk).toContainText("Gate 1");
 });
 test("prompt match, simulated reply, block across all sections and reset",async({page:p})=>{
  await tab(p,"Rendezvous");await button(p,"Reply to prompt 1").click();
  await p.getByLabel("Your reply").fill("Can you teach me to shoot film?");
  await button(p,"Send like with reply").click();await button(p,"Message").click();
  await expect(p.locator(".rv-context")).toContainText("prompt 1");
  await p.getByLabel("Message",{exact:true}).fill("Free after class?");
  await button(p,"Send").click();
  await expect(p.locator(".rv-theirs").first()).toBeVisible();
  await actor(p,"Mira");await button(p,"Messages").click();
  await p.locator(".rv-person").filter({hasText:"Arjun"}).click();
  await expect(p.getByText("Free after class?")).toBeVisible();
  await button(p,"Conversation options").click();await button(p,"Block").click();await button(p,"Confirm block").click();
  await expect(p.locator(".rv-card")).toBeVisible();
  await tab(p,"Wall");await expect(p.locator(".w-post").first()).toBeVisible();
  await expect(p.locator(".wall")).not.toContainText("Arjun Khanna");
  await tab(p,"Scene");await expect(p.locator(".sc-plan").first()).toBeVisible();
  await expect(p.locator(".scene")).not.toContainText("Chai & case prep");
  await button(p,"Reset").click();await button(p,"Reset all accounts").click();
  await expect(p.locator(".tc-switch")).toContainText("Arjun");
  await tab(p,"Rendezvous");await expect(p.locator(".rv-card h2")).toHaveText("Mira");
 });
 test("one-sided photo reply stays hidden until mutual, no third party messages",async({page:p})=>{
  await tab(p,"Profile");await p.getByLabel("Simulate chat replies").uncheck();
  await tab(p,"Rendezvous");await button(p,"Pass").click();
  await expect(p.locator(".rv-card h2")).toHaveText("Tara");
  await button(p,"Reply to photo 1").click();await p.getByLabel("Your reply").fill("Nice photo");
  await button(p,"Send like with reply").click();
  await expect(p.locator(".rv-card h2")).toHaveText("Kabir");
  await actor(p,"Tara");await expect(p.locator(".tc-bell i")).toHaveCount(0);
  await button(p,"Messages").click();await expect(p.getByText("Nice photo")).toHaveCount(0);
  await button(p,"Back").click();await button(p,"Like").click();await button(p,"Message").click();
  await expect(p.locator(".rv-theirs")).toContainText("Nice photo");
  await p.getByLabel("Message",{exact:true}).fill("Thanks!");await button(p,"Send").click();
  await expect(p.getByText("Thanks!")).toBeVisible();
  await actor(p,"Kabir");await button(p,"Messages").click();
  await expect(p.locator(".rv-person")).toHaveCount(0);
  await actor(p,"Arjun");await button(p,"Messages").click();
  await expect(p.locator(".rv-person").filter({hasText:"Tara"})).toContainText("Thanks!");
 });
 test("new poll and event receive local responses",async({page:p})=>{
  await button(p,"New post").click();await p.getByLabel("Post text").fill("Practice this week?");
  await button(p,"Poll").click();
  await p.getByLabel("Option 1").fill("Today");await p.getByLabel("Option 2").fill("Tomorrow");
  await button(p,"Post").click();
  await expect(p.getByText("Practice this week?")).toBeVisible();
  await tab(p,"Scene");await button(p,"Create event").click();
  await p.getByLabel("Title",{exact:true}).fill("Open practice");await button(p,"Tomorrow").click();
  await button(p,"6 pm").click();await p.getByLabel("Location",{exact:true}).fill("Sports complex");
  await button(p,"Publish event").click();
  await expect(p.getByText("Open practice",{exact:true})).toBeVisible();
  await p.locator(".tc-bell").click();
  await expect(p.getByText(/voted in your poll/)).toBeVisible();
  await p.getByText(/joined Open practice/).click();
  await expect(p.locator(".sc-summary")).toContainText("1 confirmed");
  await p.locator(".tc-bell").click();await p.getByText(/voted in your poll/).click();
  await expect(p.locator(".w-poll")).toContainText("1 vote");
 });
 test("ten likes per account, reload discards simulated decisions",async({page:p})=>{
  await tab(p,"Rendezvous");
  for(let i=0;i<10;i++){
    await expect(p.locator(".rv-count")).toContainText((10-i)+" of 10");
    await button(p,"Like").click();
    if([0,3,5,8].includes(i))await button(p,"Keep exploring").click();
  }
  await expect(button(p,"Like")).toBeDisabled();
  await actor(p,"Tara");await expect(button(p,"Like")).toBeEnabled();
  await p.reload();await tab(p,"Rendezvous");await expect(p.locator(".rv-count")).toContainText("10 of 10");
 });
});
