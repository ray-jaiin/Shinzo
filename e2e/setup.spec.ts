import {test,expect} from "@playwright/test"
test("health remains a non-caching operational endpoint, not a launch dependency",async({request,page})=>{
 const r=await request.get("/api/health")
 expect(r.status()).toEqual(200)
 expect(r.headers()["cache-control"]).toMatch(/no-store/)
 expect(Object.keys(await r.json()).sort()).toEqual(["checkedAt","status"])
 let checks=0
 await page.route("**/api/health",r=>{checks++;return r.abort()})
 await page.goto("/?launch=1")
 await expect(page.getByText("Access restricted")).toBeVisible()
 expect(checks).toBe(0)
})
