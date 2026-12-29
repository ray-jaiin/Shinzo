import {test,expect} from "@playwright/test";
import sharp from "sharp";

test("home screen manifest, icons and responsive installation help",async({page,request})=>{
  await page.goto("/?launch=1");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href","/manifest.webmanifest");
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("crossorigin","use-credentials");
  const manifest=await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.start_url).toBe("/?launch=1");
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.map((i:{sizes:string})=>i.sizes)).toEqual(["192x192","192x192","512x512","512x512"]);
  for(const icon of [...manifest.icons,{src:"/ah2/brand/icon-180.png",sizes:"180x180"}]){
    const response=await request.get(icon.src);
    expect(response.ok()).toBe(true);
    const image=await sharp(await response.body()).metadata();
    expect(image.width+"x"+image.height).toBe(icon.sizes);
  }

  for(const width of [320,390,430,768,1440]){
    await page.setViewportSize({width,height:780});
    await page.locator(".install-help summary").click();
    await expect(page.getByText(/Use your own device/)).toBeInViewport({ratio:1});
    await expect.poll(()=>page.evaluate(()=>document.querySelector("details.install-help")!.getBoundingClientRect().bottom<=document.querySelector("nav")!.getBoundingClientRect().top+1)).toBe(true);
    await page.locator(".install-help summary").click();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect(await page.locator(".install-help summary").evaluate(el=>el.clientHeight)).toBeGreaterThanOrEqual(44);
  }
});

test("offline navigation hides private data, retries the same link and never caches APIs",async({page,context})=>{
  await page.goto("/");
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const id="00000000-0000-4000-8000-000000000001";
  await context.setOffline(true);
  try{
    expect(await page.evaluate(()=>fetch("/api/health").then(()=>false,()=>true))).toBe(true);
    const offline=await page.goto("/wall?post="+id);
    expect(offline?.status()).toBe(503);
    expect(offline?.headers()["cache-control"]).toContain("no-store");
    await expect(page.getByRole("heading",{name:"Can’t reach AfterHours"})).toBeVisible();
    expect(await page.content()).not.toContain(id);
    expect(await page.evaluate(()=>caches.keys())).toEqual([]);
  }finally{await context.setOffline(false)}
  await page.getByRole("link",{name:"Try again"}).click();
  await expect(page.getByText("What can I share?")).toBeVisible();
  expect(page.url()).toContain("/wall?post="+id);
  expect(await page.evaluate(()=>fetch("/api/health").then(r=>r.ok))).toBe(true);
});

test("online launch and recovery use native requests even with an active worker",async({page})=>{
  await page.goto("/");
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  for(const url of ["/?launch=1","/profile","/wall","/access","/reconnect.html?next=https://example.org"]){
    const response=await page.goto(url);
    expect(response?.fromServiceWorker(),url).toBe(false);
    expect(response?.ok(),url).toBe(true);
    if(url==="/access")await expect(page.getByRole("heading",{name:"My profile",exact:true})).toBeVisible();
  }
  const enter=page.getByRole("link",{name:"Open AfterHours"});
  await expect(enter).toHaveAttribute("href","/?launch=1");
  await enter.click();
  await expect(page).toHaveURL("/?launch=1");
  expect(await page.evaluate(()=>caches.keys())).toEqual([]);
});
