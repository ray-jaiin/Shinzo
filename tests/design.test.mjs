import test from "node:test";
import assert from "node:assert/strict";
import {choose, order, posts, plans, ist, stamp} from "../review/model.ts";

test("Vote and RSVP are exclusive and reversible",()=>{
 for(const value of [-1,1]){
  assert.equal(choose(0,value),value);
  assert.equal(choose(value,-value),-value);
  assert.equal(choose(value,value),0);
 }
});
test("Wall sorts by engagement adjusted for age, then freshness and id",()=>{
 assert.deepEqual(order(posts,"Trending").map(p=>p.id),[1,2,3,5,4,6]);
 assert.deepEqual(order(posts,"Polls").map(p=>p.id),[2,6]);
 assert.equal(order(posts,"New")[0].id,4);
 const a=posts[0], b={...a,id:8};
 assert.equal(order([a,b],"Trending")[0].id,8);
});
test("Event dates roll over at midnight IST and plans start in the future",()=>{
 const t=stamp("2026-12-31","23:59");
 assert.equal(ist(t+60000),"2027-01-01T00:00");
 assert.ok(plans(t).every(p=>p.start>t));
 assert.equal(ist(plans(t)[0].start),"2027-01-01T18:00");
});
