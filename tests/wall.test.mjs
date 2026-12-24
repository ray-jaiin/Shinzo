import {test} from 'node:test';
import assert from 'node:assert/strict';
import {wallPayload,ordered,threadOrder} from '../src/lib/wall.ts';
const id=crypto.randomUUID(),token=crypto.randomUUID();
test("Wall accepts only allowed fields and valid text or poll values",()=>{
 const post={op:"post",text:" Hello ",token};
 assert.deepEqual(wallPayload({...post,who:id,picture:"private",branch:"Other",attach:1}),{text:"Hello",token,attach:false});
 for(const options of [[],["a"],["a"," A "],["a",null],["a","b","c","d","e"],["a","b".repeat(61)]]){
  assert.equal(wallPayload({...post,options}),null);
 }
 assert.deepEqual(wallPayload({...post,options:[" A "," B "]}).options,["A","B"]);
 for(const d of [{...post,text:" "},{...post,text:"x".repeat(1201)},{...post,op:"reply",id,text:"y".repeat(501)},
  {...post,op:"reply",id,options:["A","B"]},{op:"vote",id,value:"1"},{op:"poll",id,value:1.5},
  {op:"block",id:"bad"},{op:"image",id},{op:"report",id,kind:"account",reason:"invalid"}])assert.equal(wallPayload(d),null);
});
test("Wall ranking discounts age and breaks ties by date then ID",()=>{
 const now=Date.now(),row=(id,min,score,replies=0)=>({id,created:new Date(now-min*60000).toISOString(),score,replies});
 const data=[row("a",0,1),row("b",60,2),row("c",0,1),{...row("d",30,0,3),options:["A","B"]},{...row("e",1,9),root:"b"}];
 const ids=tab=>ordered(data,tab,now).map(x=>x.id);
 assert.deepEqual(ids(0),["d","c","a","b"]);assert.deepEqual(ids(1),["c","a","d","b"]);assert.deepEqual(ids(2),["d"]);
});
test("Thread sorting keeps nested replies attached to their parent",()=>{
 const items=[{id:"a",root:"p",score:2,created:"2026-12-01"},{id:"b",root:"p",parent:"a",score:9,created:"2026-12-03"},
 {id:"c",root:"p",score:1,created:"2026-12-02"},{id:"p"}];
 assert.deepEqual(threadOrder(items,false).map(i=>i.id),["a","b","c"]);
 assert.deepEqual(threadOrder(items,true).map(i=>i.id),["c","a","b"]);
});
