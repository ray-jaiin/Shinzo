import test from 'node:test';
import assert from 'node:assert/strict';
import {position,latestRead} from '../src/lib/feed.ts';

test('return state contains only a bounded index, offset and page count',()=>{
  assert.deepEqual(position(2,703.5,75),{tab:2,top:703.5,limit:75});
  assert.deepEqual(position(9,-5,2),{tab:0,top:0,limit:25});
  assert.deepEqual(position('1',Infinity,'50'),{tab:0,top:0,limit:25});
  assert.deepEqual(position({id:1},NaN,0),{tab:0,top:0,limit:25});
});

function waitForAbort(signal){
  return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('stopped')),{once:true}));
}
test('a new feed read supersedes its predecessor and remains cancellable',async()=>{
  const reads=latestRead();
  const first=assert.rejects(reads.run(waitForAbort),/stopped/);
  const second=assert.rejects(reads.run(waitForAbort),/stopped/);
  await first;
  reads.cancel();
  await second;
  assert.equal(await reads.run(async signal=>!signal.aborted),true);
});

test('stalled feed reads time out at 15 seconds and do not replay',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let count=0,signal;
  const result=assert.rejects(latestRead().run(s=>{count++;signal=s;return waitForAbort(s)}),/stopped/);
  t.mock.timers.tick(14999);
  assert.equal(signal.aborted,false);
  t.mock.timers.tick(1);
  await result;
  assert.equal(count,1);
});
