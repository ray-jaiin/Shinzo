import {test,expect} from "@playwright/test"
test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
test("closed shell is keyboard reachable and never preloads private data",async({page})=>{
 const requests:string[]=[]
 page.on("request",r=>{if(r.url().includes("/api/"))requests.push(r.url())})
 await page.goto("/?launch=1")
 await expect(page.locator("nav")).toBeHidden()
 await page.keyboard.press("Tab")
 await expect(page.getByRole("link",{name:"Return to sign in"})).toBeFocused()
 await page.setViewportSize({width:844,height:390})
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 expect(requests).toEqual([])
})
test("old pilot and practice URLs never grant access or persist private content",async({page,request})=>{
 for(const area of ["wall","scene","profile"]){
  const r=await request.get("/api/shinzo?area="+area)
  expect(r.status()).toBe(403)
  expect(r.headers()["cache-control"]).toContain("no-store")
 }
 await page.goto("/events?practice=1")
 await expect(page.getByText("Access restricted")).toBeVisible()
 await expect(page.locator(".sc-test,.scene,.sz-plan")).toHaveCount(0)
})
