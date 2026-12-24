import test from 'node:test';
import assert from 'node:assert/strict';
import {destination,withDestination} from '../src/lib/destination.ts';
import {requestJSON} from '../src/lib/private-request.ts';
const id='00000000-0000-4000-8000-000000000001';

test('only local post and event links survive sign-in',()=>{
  for(const next of ['/wall?post='+id,'/events?event='+id]){
    assert.equal(destination(next),next);
    for(const page of ['/access','/account?entry=login']){
      const link=new URL(withDestination(page,next),'https://example.test');
      assert.equal(link.searchParams.get('next'),next);
      assert.equal(link.searchParams.get('entry'),page.includes('?')?'login':null);
    }
    for(const value of [[next],null,undefined,'https://example.com'+next,'/'+next,next+'&practice=1',next+'#x',next+'\n','/activity','/wall?post=1','/events?post='+id]){
      assert.equal(destination(value),'');
      assert.equal(withDestination('/access',value),'/access');
    }
  }
});

test('a stalled response body times out without replay and a fresh request works',async t=>{
  let attempts=0;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(options.cache,'no-store');
    assert.equal(options.mode,'same-origin');
    assert.equal(options.referrerPolicy,'origin');
    assert.equal(options.redirect,'error');
    assert.equal(options.credentials,'same-origin');
    attempts++;
    if(attempts===1)return {json:()=>new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(new Error('aborted'))))};
    return Response.json({ok:true});
  });
  await assert.rejects(requestJSON('/api/profile',{method:'PUT'},15),/timed out/);
  assert.equal(attempts,1);
  assert.deepEqual((await requestJSON('/api/profile')).data,{ok:true});
  assert.equal(attempts,2);
});
