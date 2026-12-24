import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eventTime,ist,ended,scenePayload,when} from '../src/lib/scene.ts';

test('Scene uses IST for midnight, date validity and the two hour window',()=>{
 const ms=eventTime("2026-12-31","23:59");
 assert.equal(ist(ms+60000),"2027-01-01T00:00");
 assert.ok(Number.isNaN(eventTime("2027-02-29","18:00")));
 assert.ok(Number.isNaN(eventTime("2027-01-01","24:00")));
 const start=new Date(ms).toISOString();
 assert.match(when(start,ms),/^Today/);assert.match(when(start,ms+60000),/^31 Dec 2026/);
 assert.equal(ended({start},ms+7199999),false);assert.equal(ended({start},ms+7200000),true);
});
test('Event input strips spoofed identity, media, roles and status',()=>{
 const token=crypto.randomUUID();
 const input={title:"Study group",category:"Academic",place:"Library",start:new Date().toISOString(),capacity:null,body:"",token,mode:"approval",society:null};
 assert.deepEqual(scenePayload({...input,op:"create",host:"bad",media:"private",approved:true,manager:true}),input);
 for(const value of [{mode:"fake"},{society:"one"},{category:"invalid"},{place:" "},{start:"broken"},{title:"x"},{body:"x".repeat(801)},{capacity:-1},{capacity:0.3}])
  assert.equal(scenePayload({...input,...value,op:"create"}),null);
 const key={id:token,revision:token};
 for(const v of [{op:"respond",choice:"approve"},{op:"review",choice:"approved"},{op:"comment",text:""},{op:"invite",ref:"user"},{op:"image"},{op:"read"},{op:"report",reason:"unknown"}])
  assert.equal(scenePayload({...key,...v}),null);
 assert.deepEqual(scenePayload({...key,op:"respond",choice:"yes",status:"approved",who:token}),{...key,choice:"yes"});
});
