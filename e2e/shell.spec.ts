import {test,expect} from "@playwright/test";

test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});

test("four tabs, logo, history and directory stay in one document",async({page})=>{
  const errors:string[]=[], documents:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(r.isNavigationRequest())documents.push(new URL(r.url()).pathname)});
  await page.goto("/dating",{waitUntil:"networkidle"});
  const dock=page.locator("nav.dock");
  const routes=[["Scene","/events"],["Wall","/wall"],["Profile","/profile"],["Rendezvous","/dating"]];
  for(const [name,url] of routes){
    await dock.getByText(name,{exact:true}).tap();
    await expect(page).toHaveURL(url);
    await expect(dock.locator('[aria-current="page"]')).toHaveText(name);
    await expect(page.locator("h1")).toContainText(name.toLowerCase()==="profile"?"My profile":name);
  }
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("My profile");
  await page.goForward();
  await expect(page.locator("h1")).toHaveText("Rendezvous");
  await page.locator(".wordmark").tap();
  await expect(page.locator(".result")).toContainText("Server online");
  await page.locator('main a[href="/wall"]').tap();
  await expect(page.locator("h1")).toHaveText("Wall");
  expect(documents).toEqual(["/dating"]);
  expect(errors).toEqual([]);
});

test("offline tap stays in place and explicit retry opens the intended tab",async({page,context})=>{
  await page.goto("/events",{waitUntil:"networkidle"});
  const initial=await page.evaluate(()=>performance.timeOrigin);
  await context.setOffline(true);
  try{
    await page.locator('.dock a[href="/wall"]').tap();
    await expect(page.locator(".route-retry[role=alert]")).toContainText("offline");
    await expect(page).toHaveURL("/events");
  }finally{await context.setOffline(false)}
  await page.getByRole("button",{name:"Retry"}).tap();
  await expect(page.locator("h1")).toHaveText("Wall");
  expect(await page.evaluate(()=>performance.timeOrigin)).toBe(initial);
});

test("landscape rotation, rapid taps and keyboard return leave one active tab",async({page})=>{
  await page.goto("/wall",{waitUntil:"networkidle"});
  await page.setViewportSize({width:844,height:390});
  await page.locator(".dock").evaluate(nav=>{
    nav.querySelector<HTMLAnchorElement>('[href="/dating"]')!.click();
    nav.querySelector<HTMLAnchorElement>('[href="/events"]')!.click();
  });
  await expect(page.locator("h1")).toHaveText("Scene");
  await expect(page.locator('.dock [aria-current]')).toHaveText("Scene");
  await expect(page.locator(".dock")).toBeInViewport({ratio:1});
  await page.setViewportSize({width:320,height:568});
  await page.locator('.dock a[href="/profile"]').focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("h1")).toHaveText("My profile");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("without JavaScript the tab links still work",async({browser,baseURL})=>{
  const page=await browser.newPage({javaScriptEnabled:false,baseURL});
  try{
    await page.goto("/dating");
    await page.locator('.dock a[href="/events"]').click();
    await expect(page.locator("h1")).toHaveText("Scene");
  }finally{await page.close()}
});

test("no unsolicited navigation or private prefetch on idle tabs", async({page})=>{
  const seen:string[]=[];
  page.on("request",request=>{
    const path=new URL(request.url()).pathname;
    if(["/profile","/account","/events","/wall","/admin","/access","/activity"].includes(path)||path.startsWith("/api/"))seen.push(path);
  });
  await page.goto("/dating",{waitUntil:"networkidle"});
  await page.locator('.dock a[href="/profile"]').hover();
  await page.waitForLoadState("networkidle");
  expect(seen).toEqual([]);
});

test("slow route feedback marks the intended tab until navigation completes",async({page})=>{
  await page.goto("/dating",{waitUntil:"networkidle"});
  let finish!:()=>void;
  const delay=new Promise<void>(done=>{finish=done});
  await page.route("**/events?*",async route=>{await delay;await route.continue()});
  try{
    await page.locator('.dock a[href="/events"]').tap();
    await expect(page.locator('.shell[data-routing=pending]')).toHaveAttribute("data-intent","/events");
    await expect(page.locator('.dock [aria-current]')).toHaveText("Rendezvous");
  }finally{finish()}
  await expect(page.locator('.dock [aria-current]')).toHaveText("Scene");
  await expect(page.locator('.shell')).toHaveAttribute("data-routing","ready");
  await expect(page.locator('.shell[data-intent]')).toHaveCount(0);
});
