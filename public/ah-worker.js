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
 if(url.origin!==self.location.origin||!/^\/(?:profile|access|account|wall|events|dating|activity|admin)?\/?$/.test(url.pathname))return;
 event.respondWith(fetch(request).catch(()=>new Response(offline,{
  status:503, headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store",
    "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    "Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}
 })));
});
const offline=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Connection lost · AfterHours</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;background:#f6f6f9;color:#17171c;font:16px/1.5 system-ui,sans-serif}
main{background:white;max-width:656px;width:100%;min-height:100vh;min-height:100dvh;padding:calc(env(safe-area-inset-top) + 16px) 22px calc(env(safe-area-inset-bottom) + 24px);display:flex;flex-direction:column}
header{display:flex;gap:7px;align-items:center;font-size:19px;font-weight:800;letter-spacing:-.04em}
section{margin:auto;max-width:330px;text-align:center;padding-block:35px}
h1{font-size:24px;line-height:1.25;letter-spacing:-.035em;margin:20px 0 8px}
p{color:#626270;margin:0 0 24px}a{display:block;padding:12px 20px;border-radius:26px;background:#7138d9;color:white;text-decoration:none;font-weight:700}
span{display:grid;place-items:center;color:#7138d9;width:72px;height:72px;border-radius:50%;background:#f1ebff;margin:auto}
</style>
<main><header><svg aria-hidden="true" width="30" height="26" xmlns="http://www.w3.org/2000/svg" viewBox="46 128 173 136">
  <defs><linearGradient id="ribbon" x1="18%" y1="0%" x2="76%" y2="100%">
    <stop stop-color="#ff936c"/><stop offset="1" stop-color="#ec4476"/>
  </linearGradient><mask id="gap" maskUnits="userSpaceOnUse" x="40" y="120" width="200" height="160">
    <rect x="40" y="120" width="200" height="160" fill="white"/>
    <path d="M85 189C113 189 128 225 156 256" stroke="black" stroke-width="21" fill="none"/>
  </mask></defs>
  <g fill="none" stroke="url(#ribbon)" stroke-width="14" stroke-linejoin="round">
    <g mask="url(#gap)"><path d="M144 213C145 185 144 149 158 139C168 131 183 135 184 150C185 170 164 190 144 213Z"/>
    <path d="M154 225C160 207 176 192 191 193C205 194 211 205 211 220V256" stroke-linecap="round"/>
</g>
    <path d="M125 231C113 244 101 256 85 256C44 256 44 189 85 189C113 189 128 225 156 256" stroke-linecap="round"/>
  </g>
</svg>afterhours</header><section>
<span><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 2l20 20M2 8a17 17 0 014-2M10 5a17 17 0 0112 3M5 12a10 10 0 015-2M15 10a10 10 0 014 2M8.5 15.5a5 5 0 017 0M12 19h.01"/></svg></span>
<h1>Can’t reach AfterHours</h1><p>Reconnect to Wi-Fi or mobile data, then try again. Private pages are unavailable offline.</p>
<a href="">Try again</a><a style="margin-top:12px;color:#5724b6;background:white" href="/reconnect.html">Reopen private pilot</a></section></main></html>`;
