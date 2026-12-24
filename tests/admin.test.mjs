import {test} from "node:test";
import assert from "node:assert/strict";
import {adminInput} from "../src/lib/admin-input.ts";
const id="00000000-0000-4000-8000-000000000001";
test("Dashboard accepts only declared fields and never forwards role, actor, media paths or receipts",()=>{
 const args={who:id,id,slot:1,ticket:id,path:"x.webp",moderator:true};
 assert.deepEqual(adminInput({...args,op:"overview"}),{op:"overview",payload:{}});
 assert.equal(adminInput({...args,op:"received"}),null);
 const result=adminInput({...args,op:"photo"});
 assert.equal(result.payload.slot,1);
 for(const name of ["who","path","moderator"])assert.equal(name in result.payload,false);
 for(const slot of ["2",0,4,{},null])assert.equal(adminInput({...args,op:"photo",slot}),null);
});
test("Decisions require complete inputs and confirmations",()=>{
 for(const op of ["approve","enable","assign"]){
  const data={op,id,person:id,ticket:id};
  assert.equal(adminInput(data),null);
  assert.ok(adminInput({...data,confirmed:true}));
 }
 for(const note of ["x"," ",null,"\u0000never","x".repeat(301)])assert.equal(adminInput({op:"ban",note,person:id}),null);
 assert.equal(adminInput({op:"restore",person:id,note:"Reviewed"}),null);
 assert.equal(adminInput({op:"lookup",query:" "}),null);
});
