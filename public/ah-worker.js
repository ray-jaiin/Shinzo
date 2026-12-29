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
<main><header><svg style="width:142px;height:auto" xmlns="http://www.w3.org/2000/svg" width="197" height="37" viewBox="18 12 197 37"><g transform="translate(6.6 -20.7) scale(.26)"><defs><linearGradient id="ribbon" x1="18%" y1="0%" x2="76%" y2="100%">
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
  </g></g><path fill="#17171C" fill-rule="evenodd" d="M75.4 29.6C75.7 26.5 78.6 24.1 82.3 24.1C86.8 24.1 88.9 26.6 88.9 30.6V39H85.6L85.25 36.9Q83.9 39.4 80.4 39.4C76.9 39.4 75 37.4 75 34.9C75 31.5 77.6 30.1 81.4 30.1H85V29.9Q85 27.3 82.1 27.3Q79.8 27.3 79.3 29.6ZM85 32.6H81.95C80 32.6 79 33.3 79 34.6Q79 36.2 81.4 36.2Q84.6 36.2 85 32.6ZM92 39V27.7H90V24.4H92V23.4Q92 18 97.7 18H99.3V21.4H98.2Q96 21.4 96 23.4V24.4H99.3V27.7H96V39ZM103.1 27.7H100.6V24.4H103.2L103.7 20.6H107.1V24.4H110.7V27.7H107.1V33.8Q107.1 35.6 109 35.6H110.8V39H108.1Q103.1 39 103.1 34.1ZM126.4 32.8H115.7Q116 36.1 119.3 36.1Q121.5 36.1 122.2 34.3H126.2C125.5 37.3 122.9 39.4 119.25 39.4C114.6 39.4 111.6 36.1 111.6 31.7C111.6 27.3 114.7 24.1 119.1 24.1C123.6 24.1 126.5 27.3 126.5 31.2ZM115.8 30.2H122.5Q122.3 27.3 119.2 27.3Q116.5 27.3 115.8 30.2ZM128.8 39V24.4H132.3L132.7 27.1Q134.2 24.05 138.1 24.05V28.2H137.1Q132.8 28.2 132.8 32.4V39ZM140.1 39V18.2H144.1V26.5Q145.6 24.1 149.1 24.1C152.7 24.1 154.65 26.5 154.65 30.9V39H150.7V31.3Q150.7 27.6 147.7 27.6Q144.1 27.6 144.1 31.8V39ZM156.65 31.7A7.56 7.66 0 1 1 171.77 31.7A7.56 7.66 0 1 1 156.65 31.7ZM160.65 31.7A3.56 4.19 0 1 0 167.77 31.7A3.56 4.19 0 1 0 160.65 31.7ZM173.8 24.4H177.8V32.15Q177.8 35.9 180.9 35.9Q184.3 35.9 184.3 31.6V24.4H188.3V39H184.8L184.5 36.9Q182.8 39.4 179.4 39.4Q173.8 39.4 173.8 32.8ZM190.9 39V24.4H194.4L194.8 27.1Q196.3 24.05 199.9 24.05V28.2H199Q194.9 28.2 194.9 32.4V39ZM213.7 28.8H210Q209.7 27 207.5 27Q205.4 27 205.4 28.4C205.4 30.8 214 29.4 214 34.6Q214 39.4 207.9 39.4Q201.9 39.4 201.2 34.2H205.1Q205.5 36.4 207.95 36.4Q210.2 36.4 210.2 35C210.2 32.4 201.6 33.9 201.6 28.7Q201.6 24.1 207.6 24.1Q213 24.1 213.7 28.8Z"/></svg></header><section>
<span><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 2l20 20M2 8a17 17 0 014-2M10 5a17 17 0 0112 3M5 12a10 10 0 015-2M15 10a10 10 0 014 2M8.5 15.5a5 5 0 017 0M12 19h.01"/></svg></span>
<h1>Can’t reach AfterHours</h1><p>Reconnect to Wi-Fi or mobile data, then try again. Private pages are unavailable offline.</p>
<a href="">Try again</a><a style="margin-top:12px;color:#5724b6;background:white" href="/reconnect.html">Reopen private pilot</a></section></main></html>`;
