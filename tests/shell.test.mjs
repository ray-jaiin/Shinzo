import test from 'node:test';
import assert from 'node:assert/strict';
import {campusPath,withDestination} from '../src/lib/destination.ts';

test('only campus destinations and exact share links enter the shell',()=>{
  const id='00000000-0000-4000-8000-000000000001';
  for(const path of ['/','/profile','/wall','/events','/dating','/admin','/account','/activity','/activity?view=help','/access','/account?entry=login']){
    assert.equal(campusPath(path),true,path);
  }
  for(const path of ['/wall?post='+id,'/events?event='+id]){
    assert.ok(campusPath(path));
    for(const base of ['/access','/account','/account?entry=login']){
      const link=withDestination(base,path);
      assert.equal(campusPath(link),true);
      assert.equal(campusPath(link+'&next=bad'),false);
    }
  }
  for(const path of ['/admin?practice=1','/api/profile','https://example.org','//other.test','/events#link','/wall?post=1',
      '/account?next=%2f%2fother.test','/access?next=%','/access?next=javascript:alert(1)','/access?next=','/account?entry=login&next=%2Fadmin']){
    assert.equal(campusPath(path),false,path);
  }
});
