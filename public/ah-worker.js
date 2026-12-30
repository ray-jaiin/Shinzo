// M17 offline brand. No private cache.
// Only document navigations need an offline fallback. Never store pages, images,
// API traffic, account information or pending writes. Let the browser handle all
// other requests normally, including the independent server check.
// Use the browser's native navigation for online loads and HTTP login prompts.
// Only replace a failed request when the device reports it is offline.
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{
 if(self.navigator.onLine!==false)return;
 const request=event.request;
 if(request.method!=="GET"||request.mode!=="navigate")return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin||!/^\/(?:profile|access|account|wall|events|market|dating|activity|admin)?\/?$/.test(url.pathname))return;
 event.respondWith(fetch(request).catch(()=>new Response(offline,{
  status:503, headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store",
    "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    "Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}
 })));
});
const offline=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Connection lost · Shinzo</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;background:#f6f6f9;color:#17171c;font:16px/1.5 system-ui,sans-serif}
main{background:white;max-width:656px;width:100%;min-height:100vh;min-height:100dvh;padding:calc(env(safe-area-inset-top) + 16px) 22px calc(env(safe-area-inset-bottom) + 24px);display:flex;flex-direction:column}
header{display:flex;gap:7px;align-items:center;font-size:19px;font-weight:800;letter-spacing:-.04em}
section{margin:auto;max-width:330px;text-align:center;padding-block:35px}
h1{font-size:24px;line-height:1.25;letter-spacing:-.035em;margin:20px 0 8px}
p{color:#626270;margin:0 0 24px}a{display:block;padding:12px 20px;border-radius:26px;background:#101113;color:white;text-decoration:none;font-weight:700}
span{display:grid;place-items:center;color:#101113;width:72px;height:72px;border-radius:50%;background:#f1ebff;margin:auto}
</style>
<main><header><svg style="width:130px;height:auto" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1160" height="320" viewBox="0 0 116 32"><g transform="translate(0 0) scale(1)"><g transform="translate(0 0) scale(0.32)"><path d="M50 0H66 C77.4 0 85.4 1.8 91.6 8.4 C98.2 14.6 100 22.6 100 34 V66 C100 77.4 98.2 85.4 91.6 91.6 C85.4 98.2 77.4 100 66 100 H34 C22.6 100 14.6 98.2 8.4 91.6 C1.8 85.4 0 77.4 0 66 V34 C0 22.6 1.8 14.6 8.4 8.4 C14.6 1.8 22.6 0 34 0Z" fill="#C6FC05"/><path d="M50 0H66 C77.4 0 85.4 1.8 91.6 8.4 C98.2 14.6 100 22.6 100 34 V66 C100 77.4 98.2 85.4 91.6 91.6 C85.4 98.2 77.4 100 66 100 H34 C22.6 100 14.6 98.2 8.4 91.6 C1.8 85.4 0 77.4 0 66 V34 C0 22.6 1.8 14.6 8.4 8.4 C14.6 1.8 22.6 0 34 0Z" fill="none" transform="translate(.4 .4) scale(.992)" stroke="#FFFFFF" stroke-opacity=".14" stroke-width=".75"/><g fill="#101113" transform="translate(50 50) scale(0.66666667)"><path d="M32.5 -36H-14A18.5 18.5 0 0 0 -14 1H-3.5V-17H32.5Z"/><path transform="rotate(180)" d="M32.5 -36H-14A18.5 18.5 0 0 0 -14 1H-3.5V-17H32.5Z"/></g></g><g transform="translate(40 6.24) scale(0.21435018050541516)"><g fill="#101113" fill-rule="evenodd" transform="translate(-367.24 -81.8)"><path d="M425.78 123.32 L409.65 128.38 C408.13 123.12 403.87 120.91 396.04 120.91 C390.68 120.91 387.4 122.48 387.4 125.59 C387.4 129.51 393.29 130.67 401.22 132.16 C416.97 134.95 426.77 138.96 426.77 152.11 C426.77 165.76 415.84 172.84 397.48 172.84 C381.88 172.84 371.26 167.86 367.24 156.05 L382.76 150.34 C384.57 156.26 390.56 158.91 399.3 158.91 C405.43 158.91 408.79 157.75 408.79 154.5 C408.79 150.43 402.83 149.15 393.82 147.46 C379.75 144.77 368.89 140.67 368.89 127.35 C368.89 114.05 379.49 106.78 396.36 106.78 C412.62 106.78 421.73 112.71 425.78 123.32 Z"/><path d="M431.85 171 V85.85 H451.42 V108.25 L449.18 126.13 H451.7 C454.78 112.58 462.04 106.77 472.5 106.77 C487.97 106.77 494.75 117.41 494.75 136.68 V171 H475.12 V139.55 C475.12 128.13 471.55 122.39 464.44 122.39 C456.28 122.39 451.48 129.8 451.48 143.65 V171 Z"/><path d="M502.63 108.43 H522.26 V171 H502.63 Z M500.75 90.93 C500.75 85 504.92 81.8 512.52 81.8 C520.08 81.8 524.24 85 524.24 90.93 C524.24 96.77 520.08 100.05 512.52 100.05 C504.92 100.05 500.75 96.77 500.75 90.93 Z"/><g transform="translate(99.3 0) scale(1)"><path d="M431.85 171 V108.45 H447.68 L448.33 126.19 H451.55 C454.78 112.58 462.04 106.77 472.5 106.77 C487.97 106.77 494.75 117.41 494.75 136.68 V171 H475.12 V139.55 C475.12 128.13 471.55 122.39 464.44 122.39 C456.28 122.39 451.48 129.8 451.48 143.65 V171 Z"/></g><path d="M599.38 108.46 H654.2 V124.38 L622.65 154.68 V155.51 H654.68 V171 H598.62 V155.04 L629.86 124.82 V123.81 H599.38 Z"/><path d="M689.2 106.72 C709.28 106.72 721.8 118.77 721.8 139.73 C721.8 160.34 709.43 172.9 689.2 172.9 C668.75 172.9 656.52 160.84 656.52 139.73 C656.52 118.64 669.27 106.72 689.2 106.72 Z M689.19 121.69 C680.57 121.69 676.28 127.63 676.28 139.73 C676.28 152.63 680.68 158.35 689.19 158.35 C697.99 158.35 702.15 152.63 702.15 139.73 C702.15 127.36 697.66 121.69 689.19 121.69 Z"/></g></g></g></svg></header><section>
<span><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 2l20 20M2 8a17 17 0 014-2M10 5a17 17 0 0112 3M5 12a10 10 0 015-2M15 10a10 10 0 014 2M8.5 15.5a5 5 0 017 0M12 19h.01"/></svg></span>
<h1>Can’t reach Shinzo</h1><p>Reconnect to Wi-Fi or mobile data, then try again. Private pages are unavailable offline.</p>
<a href="">Try again</a><a style="margin-top:12px;color:#5724b6;background:white" href="/reconnect.html">Open Shinzo</a></section></main></html>`;
