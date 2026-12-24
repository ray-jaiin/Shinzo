import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import crypto from "node:crypto";
import sharp from "sharp";
import * as validator from "../src/lib/rendezvous.ts";
import * as cards from "../src/lib/discovery.ts";
import * as portraits from "../src/lib/portrait.ts";

// Run the actual HTTP handlers with in-memory Auth/Storage adapters. No live accounts.
const compiled=ts.transpileModule(readFileSync(new URL("../src/app/api/rendezvous/route.ts",import.meta.url),"utf8"),
  {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const ref="00000000-0000-4000-8000-000000000002";
const revision="10000000-0000-4000-8000-000000000001";
const card={ref,revision,prompt:"A perfect Sunday",answer:"Out",prompt2:"My latest obsession",answer2:"Coffee",programme:"Biotechnology"};
function fixture(options={}){
  const calls=[],uploads=[];
  const user={id:"viewer",db:{from:()=>({select:()=>({order:()=>({data:[{name:"Biotechnology"}]})})})}};
  let eligible=true;
  const bucket={
    download:async()=>{if(options.expire)eligible=false;return {data:new Blob(["fixture"])}},
    upload:async(key,bytes)=>{uploads.push({key,bytes});return {}},
    remove:async()=>({})
  };
  const session={
    member:async()=>eligible?user:null,
    allowed:()=>!options.closed,
    fail:(error,status=400)=>Response.json({error},{status}),
    reply:body=>Response.json(body),
    privileged:()=>({storage:{from:()=>bucket},rpc:async(name,{who,op,payload})=>{
      assert.equal(who,"viewer");assert.equal(name,"ah_rendezvous");
      calls.push({op,payload});
      const data=options.rpc?.(op,calls.length)??{details:{},photos:[true,true],active:true,approved:true,
        remaining:9,card:{...card,email:"private",name:"hidden",uid:"secret"},incomingLikes:100,path:"private",ok:true};
      return {data};
    }})
  };
  const deps={"node:crypto":crypto,"@/lib/server/session":session,"@/lib/rendezvous":validator,"@/lib/discovery":cards,"@/lib/portrait":portraits};
  const handlers={};
  new Function("exports","require",compiled)(handlers,k=>deps[k]);
  function request(method="GET",query="",data){
    const body=Buffer.isBuffer(data)?data:JSON.stringify(data);
    return handlers[method](new Request("http://localhost/api/rendezvous"+query,{method,body,headers:{
      "content-length":String(body?.length||0),"content-type":Buffer.isBuffer(data)?"image/png":"application/json"
    }}));
  }
  return {request,calls,uploads};
}
test("Discovery denies closed access and limits the card fields",async()=>{
  const closed=fixture({closed:true});
  assert.equal((await closed.request()).status,403);assert.equal(closed.calls.length,0);
  const data=await (await fixture().request()).json();
  assert.deepEqual(data.card,card);
  assert.equal(data.incomingLikes,undefined);assert.equal(data.path,undefined);
  const hidden=fixture({rpc:()=>({active:false,approved:true,card})});
  assert.equal((await (await hidden.request()).json()).card,undefined);
});
test("Reject activation without explicit consent or current revision",async()=>{
  const f=fixture({rpc:()=>({unavailable:true})});
  assert.equal((await f.request("POST","",{op:"activate",consent:"true"})).status,400);
  assert.equal((await f.request("POST","",{op:"activate",consent:true})).status,409);
  assert.deepEqual(f.calls.map(x=>x.op),["activate"]);
});
test("Photo read checks permission twice and refuses stale or ambiguous cards",async()=>{
  for(const q of ["?slot=4","?slot=1&ref=","?slot=1&slot=2","?slot=1&ref=bad"])
    assert.equal((await fixture().request("GET",q)).status,400);
  const q="?slot=3&ref="+ref+"&revision="+revision;
  const r=await fixture().request("GET",q);
  assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/no-store/);
  assert.equal((await fixture({expire:true}).request("GET",q)).status,401);
  assert.equal((await fixture({rpc:(_,n)=>({path:n===1?"original":"different"})}).request("GET",q)).status,404);
});
test("Upload writes only processed owner WebP after a saved profile",async()=>{
  const img=await sharp({create:{width:80,height:60,channels:3,background:"blue"}}).png().toBuffer();
  const f=fixture();
  assert.equal((await f.request("PUT","?slot=1",img)).status,200);
  assert.match(f.uploads[0].key,/^viewer\/[\da-f-]+\.webp$/);
  assert.equal((await sharp(f.uploads[0].bytes).metadata()).format,"webp");
  assert.deepEqual(f.calls.map(x=>x.op),["read","photo"]);
  const blank=fixture({rpc:()=>({})});
  assert.equal((await blank.request("PUT","?slot=2",img)).status,400);
  assert.equal(blank.uploads.length,0);
});
test("No invalid report or forged actor, stale action and daily cap are distinct",async()=>{
  const f=fixture();
  assert.equal((await f.request("POST","",{op:"report",ref,reason:"invalid"})).status,400);
  assert.equal(f.calls.length,0);
  assert.equal((await f.request("POST","",{op:"block",ref,revision,who:"other"})).status,200);
  assert.deepEqual(f.calls[0].payload,{ref,revision,reason:null});
  for(const [result,status] of [[{limit:true},429],[{unavailable:true},409]])
    assert.equal((await fixture({rpc:()=>result}).request("POST","",{op:"like",ref,revision})).status,status);
});
test("Five reply targets, private actor identity, message retries and denied access",async()=>{
 const f=fixture();
 for(const subject of cards.subjects){
   assert.equal((await f.request("POST","",{op:"like",ref,revision,subject,note:" Nice! ",who:"fake"})).status,200);
   assert.deepEqual(f.calls.at(-1).payload,{ref,revision,subject,note:"Nice!",reason:null});
 }
 for(const invalid of [{subject:"photo4",note:"?"},{note:"hello"},{subject:"prompt1",note:" "},{subject:"photo2",note:"x".repeat(241)}])
   assert.equal((await f.request("POST","",{op:"like",ref,revision,...invalid})).status,400);
 for(const body of [{op:"like",ref},{op:"send",thread:ref,text:"no token"},{op:"chat",thread:ref,before:-4},
 {op:"send",thread:ref,token:revision,text:" "},{op:"report",thread:ref,reason:"bad"}])
   assert.equal((await f.request("POST","",body)).status,400);
 assert.equal((await f.request("POST","",{op:"send",thread:ref,text:"hello",token:revision,actor:"spoof"})).status,200);
 assert.deepEqual(f.calls.at(-1).payload,{thread:ref,text:"hello",token:revision});
 const closed=fixture({rpc:()=>({unavailable:true})});
 assert.equal((await closed.request("POST","",{op:"chat",thread:ref})).status,409);
 const list=fixture({rpc:()=>({matches:[{thread:ref,name:"Test",email:"hidden",actor:"hidden"}],likes:3})});
 assert.deepEqual(await (await list.request("POST","",{op:"inbox"})).json(),{matches:[{thread:ref,name:"Test"}]});
});
test("Optional fields absent from the public projection stay absent over HTTP",async()=>{
  const {programme,...limited}=card;
  const f=fixture({rpc:()=>({active:true,approved:true,card:{...limited,year:2029,height:167,visibility:{age:false}}})});
  assert.deepEqual((await (await f.request()).json()).card,{...limited,height:167});
});
