import { expect, test } from "@playwright/test"
// With the pilot unconfigured there is no member navigation, even on deep links.
for (const width of [320,360,390,430,768,1440]) {
 test("closed launch and direct entry exclude obsolete and private surfaces at "+width,async({page})=>{
  await page.setViewportSize({width,height:width===320?568:820})
  const requests:string[]=[]
  page.on("request",r=>{if(r.url().includes("/api/"))requests.push(new URL(r.url()).pathname)})
  for(const path of ["/","/?launch=1","/wall","/events","/dating","/market","/profile"]){
   await page.goto(path)
   await expect(page.getByText("Access restricted",{exact:true})).toBeVisible()
   await expect(page.locator("nav")).toBeHidden()
   await expect(page.locator("details,.install-help,.sz-post,.sz-plan,.ah2,form,input,textarea")).toHaveCount(0)
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  expect(requests).toEqual([])
 })
}
test("closed history and refresh do not expose member pages",async({page})=>{
 await page.goto("/wall")
 await page.goto("/events")
 for(const action of [()=>page.goBack(),()=>page.goForward(),()=>page.reload()]){
  await action()
  await expect(page.getByText("Access restricted")).toBeVisible()
  await expect(page.locator("nav")).toBeHidden()
 }
})
