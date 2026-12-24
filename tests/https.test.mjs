import test from "node:test";
import assert from "node:assert/strict";
import {pilotOrigin, trustedHost, pilotRequest, sessionFlags} from "../src/lib/pilot-origin.ts";
const site="https://pilot.example.test", local="http://localhost:3000";
const headers={host:"pilot.example.test","x-forwarded-proto":"https"};
test("one explicitly enabled canonical HTTPS address",()=>{
  assert.ok(pilotOrigin(site,"enabled"));
  assert.ok(pilotOrigin(local));
  assert.ok(pilotOrigin("http://127.0.0.1:3000"));
  assert.ok(!pilotOrigin(site));
  for(const url of [local,"https://localhost","https://127.0.0.1",site+"/",site+":443",site+":8443",site+"?a",site+"#b","https://*.test","https://a@b.test","http://a.test","bad",site+"/private"])
    assert.equal(pilotOrigin(url,"enabled"),false,url);
});
test("TLS edge and exact host required even for private reads",()=>{
  assert.ok(trustedHost(new Headers(headers),site));
  assert.ok(trustedHost(new Headers({host:"localhost:3000"}),local));
  for(const bad of [{host:"other.test"},{"x-forwarded-host":"other.test"},{"x-forwarded-proto":""},{"x-forwarded-proto":"http"},{"x-forwarded-proto":"https,http"}])
    assert.ok(!trustedHost(new Headers({...headers,...bad}),site));
});
test("same-site sibling, absent and foreign write origins denied",()=>{
  const ok=(method,extra)=>pilotRequest(new Request(site,{method,headers:{...headers,...extra}}),site);
  assert.ok(ok("GET",{}));
  for (const m of ["POST","PUT","DELETE"]) {
    assert.ok(ok(m,{origin:site}));
    for(const h of [{},{origin:"null"},{origin:"https://other.example.test"},{origin:site,"sec-fetch-site":"cross-site"}]) assert.ok(!ok(m,h));
  }
  assert.ok(!ok("GET",{origin:"https://other.example.test"}));
});
test("hosted writes, refresh and removal use secure session settings",()=>{
  assert.deepEqual(sessionFlags(site),{secure:true,path:"/",httpOnly:true,sameSite:"lax"});
  assert.equal(sessionFlags(local).secure,false);
});
