import {test,expect} from "@playwright/test"
test.use({javaScriptEnabled:false,viewport:{width:360,height:780},hasTouch:true,isMobile:true})
test("without JS the verified closed boundary is still server-rendered",async({page})=>{
 await page.goto("/")
 await expect(page.getByText("Access restricted")).toBeVisible()
 await expect(page.locator("nav")).toBeHidden()
 await expect(page.locator("form,input")).toHaveCount(0)
})
