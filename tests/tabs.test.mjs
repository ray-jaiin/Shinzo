import test from "node:test";
import assert from "node:assert/strict";
import {startTabRead,cancelTabRead,tabFetch,requestJSON} from "../src/lib/private-request.ts";

function browser(t){
 globalThis.location={pathname:"/account",search:""};
 globalThis.document={hidden:false};
 const requests=[];
 t.mock.method(globalThis,"fetch",async(url,opts)=>{
   requests.push({url,...opts});
   return Response.json({n:requests.length});
 });
 t.after(()=>{cancelTabRead();delete globalThis.document;delete globalThis.location});
 return requests;
}

test("only a direct tab request can claim a fresh same-origin GET once",async t=>{
 const calls=browser(t);
 for(const path of ["/admin","/api/auth","/account","/wall?post=1","//other","/access","/activity"])startTabRead(path);
 assert.equal(calls.length,0);
 startTabRead("/wall");
 assert.equal(calls[0].url,"/api/wall");
 assert.equal(calls[0].cache,"no-store");assert.equal(calls[0].redirect,"error");
 assert.equal(calls[0].mode,"same-origin");assert.equal(calls[0].credentials,"same-origin");
 location.pathname="/wall";
 const one=await tabFetch("/api/wall",{signal:new AbortController().signal});
 assert.equal((await one.json()).n,1);
 await tabFetch("/api/wall",{});
 assert.equal(calls.length,2);
});
test("a changed target, background, timeout or abandoned read cancels work",async t=>{
 const calls=browser(t);
 t.mock.timers.enable({apis:["setTimeout"]});
 startTabRead("/wall");startTabRead("/events");
 assert(calls[0].signal.aborted);
 t.mock.timers.tick(4000);assert(calls[1].signal.aborted);
 document.hidden=true;startTabRead("/wall");assert.equal(calls.length,2);
 document.hidden=false;startTabRead("/dating");cancelTabRead();assert(calls[2].signal.aborted);
 startTabRead("/events");location.pathname="/events";
 const ac=new AbortController();
 await tabFetch("/api/scene",{method:"GET",signal:ac.signal});ac.abort();
 assert(calls[3].signal.aborted);assert.equal(calls.length,4);
});
test("writes, media, detail links and other paths cannot consume a tab read",async t=>{
 const calls=browser(t);
 location.pathname="/wall";startTabRead("/account");
 await requestJSON("/api/profile",{method:"PUT",body:"{}"});
 await requestJSON("/api/profile");
 location.pathname="/account";location.search="?entry=login";
 await requestJSON("/api/profile");location.search="";
 await requestJSON("/api/photo");
 assert.equal((await requestJSON("/api/profile")).data.n,1);
 assert.equal(calls.length,5);assert.equal(calls[1].method,"PUT");
});
