import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
import * as discovery from '../src/lib/discovery.ts'
import * as rv from '../src/lib/rendezvous.ts'
import * as market from '../src/components/ah2/market.ts'
import {draw,makeIndex} from '../src/components/ah2/rendezvous.ts'
import prompts from '../src/components/ah2/prompts.json' with {type:'json'}
const code=ts.transpileModule(readFileSync(new URL('../src/lib/server/v3-input.ts',import.meta.url),'utf8'),
 {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText
const input={}
new Function('require','exports',code)(path=>({'../discovery':discovery,'../rendezvous':rv,
 '../../components/ah2/market':market,'../../components/ah2/prompts.json':prompts})[path],input)
const token=crypto.randomUUID(),thread=crypto.randomUUID()
const parse=(op,p,area='market')=>input.parseV3(area,{token,op,...p}).p
test('All 144 canonical snapshots and text search, no caller-assigned text or identity',()=>{
 assert.equal(new Set(prompts.map(p=>p.id)).size,144)
 const lookup=makeIndex(prompts)
 assert.equal(new Set(prompts.map(a=>a.group)).size,6)
 const details={age:25,name:'Alex',gender:'Man',intent:'Dating',bio:'Hi',songs:[],interests:['Music','Books'],seeking:['Woman'],
  captions:['','',''],shared:false,shareIntro:false,images:[token,thread,crypto.randomUUID()],visibility:{studyYear:false,branch:false,age:false,height:false}}
 for(const [i,a] of prompts.entries()){
  assert.ok(!('emoji' in a)&&lookup(a.text).includes(a))
  const answers=[a,prompts[(i+1)%144]].map(({id})=>({id,text:'Caller text',emoji:'?',answer:'Good'}))
  const {details:d}=parse('submit',{details:{...details,answers}},'rv')
  assert.deepEqual(d.answers[0],{v:3,id:a.id,text:a.text,answer:'Good'})
 }
 assert.equal(new Set(draw(prompts,[prompts[0].id],144)).size,143)
 assert.deepEqual(parse('send',{thread,text:'Hello',actor:token,seller:thread,moderator:true}),{token,thread,text:'Hello'})
})
test('Rejects malformed money, credentials, seller override, cross-feature ops and pickup fields',()=>{
 for(const price of [0,-2,9.5,'10',1e10,NaN])assert.throws(()=>parse('offer',{thread,price,rev:1}))
 for(const text of ['user@bank','https://pay.invalid','ticket code 123','QR code','9876543210'])assert.throws(()=>parse('send',{text,thread}))
 for(const op of ['like','acceptReply','schedule','pickup'])assert.throws(()=>parse(op,{thread,ref:token}))
 assert.throws(()=>parse('share',{thread,consent:false}))
 assert.throws(()=>parse('sold',{thread,rev:1,settled:false}))
 assert.throws(()=>parse('chat',{thread,before:2,after:1}))
 assert.throws(()=>input.parsePhoto('rv',new URLSearchParams({ref:token,thread,slot:'1',revision:token})))
 const details={title:'Echo',category:'Tickets',negotiable:true,quantity:2,issuer:'A',date:'2030-02-28',city:'Delhi',entry:'General',transfer:'Issuer app',confirmed:true,images:[],description:'Two together',askEach:500,faceEach:600,condition:'new',pickup:'time'}
 for(const extra of [{date:'2030-02-29'},{quantity:0},{images:[token]},{confirmed:false},{askEach:601},{transfer:'PDF'}])
  assert.throws(()=>parse('publish',{details:{...details,...extra}}))
 const sale=parse('publish',{details})
 assert.ok(!('pickup' in sale.details)&&!('condition' in sale.details))
 assert.ok(parse('publish',{details:{...details,title:'Tobacco'}}).flagged)
})
