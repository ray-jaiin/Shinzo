import test from "node:test";
import assert from "node:assert/strict";
import {validateDetails} from "../src/lib/rendezvous.ts";
const details={name:"Test",age:21,gender:"Woman",seeking:["Man"],intent:"Dating",bio:"Validation only",
 songs:["A","B","C","D","E"],interests:["Reading","Sport"],prompt:"A perfect Sunday",answer:"Badminton",prompt2:"My latest obsession",answer2:"Chess",shareIntro:false,
 low:18,high:24,programme:"",year:"",goal:""};
test("Rendezvous validates age, music, interests, filters and strips control fields",()=>{
  assert.deepEqual(validateDetails({...details,active:true,approved:true,uid:"other"},[]),details);
  for(const invalid of [{age:17},{low:17},{low:25},{seeking:[]},{seeking:["all"]},{songs:["A","B","C","D","d"]},
    {interests:["Only"]},{year:"2025"},{prompt:""},{answer2:"   "},{prompt2:details.prompt},{shareIntro:"true"},{programme:"Unknown"},{intent:"unknown"}])
    assert.equal(validateDetails({...details,...invalid},[]),null);
});
test("Visibility never bypasses age validation and optional fields are checked",()=>{
 const visibility={age:false,height:false,branch:false,studyYear:false};
 const d={...details,visibility};
 assert.deepEqual(validateDetails(d,[]),d);
 for(const invalid of [{age:17},{height:0},{studyYear:2.5},{studyYear:11},{visibility:{...visibility,age:"false"}},
  {visibility:{...visibility,height:true}},{visibility:{...visibility,studyYear:true}},{captions:["","","x".repeat(81)]}])
  assert.equal(validateDetails({...d,...invalid},[]),null);
});
