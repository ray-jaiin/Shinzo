import {test,expect} from "@playwright/test";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {existsSync} from "node:fs";

const pageFile=resolve("AfterHours-Discovery.html");
test.skip(!existsSync(pageFile),"Build the offline walkthrough with node review/build-discovery.cjs");
const targets=["photo 1","prompt 1","photo 2","prompt 2","photo 3"];
for(const [i,width] of [320,375,390,430,768,1440].entries()){
  test("private discovery walkthrough at "+width,async({page},info)=>{
    const network:string[]=[];
    page.on("request",r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
    await page.setViewportSize({width,height:844});
    await page.goto(pathToFileURL(pageFile).href);
    const button=(name:string)=>page.getByRole("button",{name,exact:true});
    const capture=async(name:string)=>{
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      expect(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll("main,dialog[open],nav a")].every(e=>e.scrollWidth<=e.clientWidth+1))).toBe(true);
      await page.screenshot({path:info.outputPath(name+".png")});
    };
    await expect(button("Like")).toBeEnabled();
    await expect(page.locator(".rv-react")).toHaveCount(5);
    await expect(page.getByRole("heading",{name:"Mira"})).toBeVisible();
    await capture("discovery");
    if(width<=430){
      const margin=width<=360?14:16;
      const cards=await page.locator(".rv-image,.rv-prompt,.rv-info,.rv-card>.rv-outline").evaluateAll(nodes=>nodes.map(el=>{
        const r=el.getBoundingClientRect();return [r.x,r.width]
      }));
      expect(cards).toEqual(Array(7).fill([margin,width-2*margin]));
      expect(await page.locator("main").evaluate(e=>getComputedStyle(e).scrollbarWidth)).toBe("none");
    }
    await button("Matches").click();
    await expect(page.getByText("Arjun")).toBeVisible();
    await capture("matches");
    await button("Back").click();
    await button("Reply to "+targets[i%5]).click();
    await expect(button("Send like with reply")).toBeDisabled();
    await page.getByLabel("Your reply").fill("Tell me more!");
    await capture("compose");
    await button("Send like with reply").click();
    await button("Message").click();
    await expect(page.getByText("Tell me more!")).toBeVisible();
    await expect(page.locator(".rv-context")).toContainText(targets[i%5]);
    await page.getByLabel("Message",{exact:true}).fill("Chai tomorrow?");
    await button("Send").click();
    await expect(page.getByText("Chai tomorrow?")).toBeVisible();
    await expect(page.locator(".rv-theirs").first()).toBeVisible();
    await capture("chat");
    await button("Back").click();
    await button("Messages").click();
    await expect(page.getByText("Mira",{exact:true})).toBeVisible();
    await capture("inbox");
    await page.getByText("Mira",{exact:true}).click();
    await button("Conversation options").click();await button("Unmatch").click();await button("Confirm unmatch").click();
    await expect(page.getByText("Match ended.")).toBeVisible();
    await button("Try daily limit").click();
    await expect(button("Like")).toBeDisabled();
    await expect(button("Reply to photo 1")).toBeDisabled();
    await button("Profile and preferences").click();
    await capture("profile");
    await button("Pause Rendezvous").click();
    await page.getByRole("checkbox").check();
    await button("Resume discovery").click();
    await button("Profile and preferences").click();await button("Edit profile and preferences").click();
    await expect(page.getByLabel("Answer 2")).toBeVisible();
    await button("Reset preview").click();
    await button("Profile options").click();
    await button("Report").click();
    await page.getByLabel("Reason").selectOption("Harassment");
    await button("Submit report").click();
    await expect(page.getByRole("heading",{name:"Tara"})).toBeVisible();
    expect(network).toEqual([]);
  });
}
test("Scroll reset, long branch, optional information and independent settings",async({page})=>{
  await page.setViewportSize({width:320,height:670});
  await page.goto(pathToFileURL(pageFile).href);
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await expect(button("Like")).toBeEnabled();
  const main=page.locator("main");
  await main.evaluate(e=>e.scrollTop=e.scrollHeight);
  expect(await page.evaluate(()=>document.querySelectorAll(".rv-image")[2].getBoundingClientRect().bottom<
    document.querySelector(".rv-decisions")!.getBoundingClientRect().top)).toBe(true);
  await button("Pass").click();
  await expect(page.getByRole("heading",{name:"Tara"})).toBeVisible();
  expect(await main.evaluate(e=>e.scrollTop)).toBe(0);
  const facts=page.locator(".rv-facts");
  await expect(facts).toContainText("Electronics and Communication Engineering");
  await facts.focus();await page.keyboard.press("ArrowRight");
  await expect.poll(()=>facts.evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
  expect(await facts.evaluate(e=>getComputedStyle(e).scrollbarWidth)).toBe("none");
  await button("Like").click();
  await expect(page.getByRole("heading",{name:"Kabir"})).toBeVisible();
  expect(await main.evaluate(e=>e.scrollTop)).toBe(0);
  await expect(facts).toHaveCount(0);
  await expect(page.locator(".rv-info .topics")).toBeVisible();
  await button("Pass").click();
  await expect(page.getByRole("heading",{name:"Meher"})).toBeVisible();
  await expect(page.locator(".rv-info")).toHaveCount(0);
  await button("Profile and preferences").click();await button("Edit profile and preferences").click();
  await page.getByLabel("Show my age").uncheck();
  await page.getByLabel("Show my branch").uncheck();
  await page.getByLabel("Photo 1",{exact:true}).fill("A morning walk");
  await button("Save changes").click();
  await expect(page.getByText("Preferences saved.")).toBeVisible();
  await button("Edit profile and preferences").click();
  await expect(page.getByLabel("Show my age")).not.toBeChecked();
  await expect(page.getByLabel("Show my branch")).not.toBeChecked();
  await expect(page.getByLabel("Show my academic year")).toBeChecked();
  await expect(page.getByLabel("Show my height")).toBeChecked();
  await expect(page.getByLabel("Photo 1",{exact:true})).toHaveValue("A morning walk");
});
test("Ten individual likes, mutual-only messaging, block and reset",async({page})=>{
  const network:string[]=[];
  page.on("request",r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
  await page.setViewportSize({width:390,height:844});
  await page.goto(pathToFileURL(pageFile).href);
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  for(let i=0;i<10;i++){
    await expect(page.locator(".rv-count")).toContainText((10-i)+" of 10");
    await button("Like").click();
    if(i%2===0)await button("Keep exploring").click();
  }
  await expect(button("Like")).toBeDisabled();
  await expect(page.locator(".rv-react:disabled")).toHaveCount(5);
  await expect(button("Pass")).toBeEnabled();
  await button("Matches").click();
  await expect(page.locator(".rv-person")).toHaveCount(6);
  await expect(page.getByText("Tara")).toHaveCount(0);
  await page.getByText("Mira",{exact:true}).click();
  await button("Conversation options").click();await button("Block").click();await button("Confirm block").click();
  await expect(page.getByText("Blocked.")).toBeVisible();
  await button("Matches").click();
  await expect(page.locator(".rv-person")).toHaveCount(5);
  await expect(page.getByText("Mira")).toHaveCount(0);
  await button("Reset preview").click();
  await expect(page.locator(".rv-count")).toContainText("10 of 10");
  expect(network).toEqual([]);
});
