import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {campus,uid,rpc} from './pilot17.mjs'
let db
const sql=async(q,args=[])=>(await db.query(q,args)).rows[0]?.x
const run=async(n,op,p={},area='wall')=>{
 try{return await sql('select public.shinzo($1,$2,$3) x',[uid(n),op,{area,flags:['live','surveys','social','requests','notices'],token:crypto.randomUUID(),...p}])}
 catch(e){throw Error(e.message+' '+e.where)}
}
const scene=(n,op,p)=>run(n,op,p,'scene')
const now=i=>new Date(Date.now()+i*60000).toISOString()
const plan={title:'Football',areaName:'North',precise:'Gate 2',start:now(30),finish:now(55),entry:'open',total:10,starting:3,link:true}
const first=async(n,id)=> (await scene(n,'feed',{id})).items?.[0]
const detail=async(n,id)=> (await run(n,'feed',{id})).items?.[0]
before(async()=>{
 db=await campus()
 assert.equal((await run(1,'feed')).error,'denied')
 await db.exec('insert into sz.ready values(true)')
 for(let n=1;n<=14;n++) assert.ok((await run(n,'rename',{accepted:true,handle:'player'+n})).ok)
})
after(async()=>{await db?.close()})
test('Private database grants, RLS, cutover, closed and excluded accounts',async()=>{
 for(const role of ['anon','authenticated']){
  assert.equal(await sql("select has_function_privilege($1,'public.shinzo(uuid,text,jsonb)','EXECUTE') x",[role]),false)
  assert.equal(await sql("select has_schema_privilege($1,'sz','USAGE') x",[role]),false)
 }
 assert.equal(await sql("select bool_and(rowsecurity) x from pg_tables where schemaname='sz'"),true)
 for(const area of ['scene','wall'])assert.equal((await sql("select public.ah_"+area+"($1,'read','{}') x",[uid(1)])).error,'denied')
 assert.equal((await run(20,'feed')).error,'denied')
 await db.exec("update after_hours_private.pilot set student_checked=false where email='case16@nsut.ac.in'")
 assert.equal((await run(16,'feed')).error,'denied')
 assert.ok((await run(2,'profile')).handle)
})
test('Alias lock, notification scope, handle retirement, quotes, private votes and ballots',async()=>{
 const p={text:'Where today?',topic:'Ask NSUT',token:crypto.randomUUID(),options:['A','B'],deadline:now(60)}
 const {id}=await run(1,'post',p)
 assert.ok(id);assert.equal((await run(1,'post',p)).duplicate,true)
 assert.equal((await run(1,'post',{...p,text:'different'})).error,'stale')
 assert.equal((await run(1,'reply',{id,mode:'name',text:'Here'})).error,'locked')
 assert.ok((await run(2,'reply',{id,text:'First'})).ok)
 const preview=await detail(3,id)
 assert.equal(preview.preview.name,'@player2')
 assert.equal(JSON.stringify(preview).includes('Student'),false)
 const alert=await sql('select label x from after_hours_private.incoming($1) where category=\'Wall\' limit 1',[uid(1)])
 assert.ok(alert.startsWith('@player2'))
 assert.equal((await run(2,'rename',{handle:'campus2'})).ok,true)
 assert.equal((await run(3,'rename',{handle:'player2'})).error,'taken')
 assert.equal((await detail(3,id)).preview.name,'@campus2')
 const {id:quote}=await run(4,'post',{text:'Check this',ref:id})
 assert.equal((await detail(5,quote)).quote.id,id)
 for(let n=2;n<=5;n++)assert.ok((await run(n,'poll',{id,value:1})).ok)
 assert.equal((await detail(5,id)).totals,undefined)
 await run(5,'poll',{id,value:0});assert.equal((await detail(5,id)).pick,undefined)
 await run(5,'poll',{id,value:2});await run(6,'poll',{id,value:2})
 assert.deepEqual((await detail(6,id)).totals,[3,2])
 assert.equal((await detail(6,id)).mode,undefined)
 await db.query("update after_hours_private.wall_items set deadline=now() where id=$1",[id])
 assert.equal((await run(5,'poll',{id,value:1})).error,'closed')
 for(const value of [1,-1,0])assert.ok((await run(5,'vote',{id,value})).ok)
 assert.equal((await detail(6,id)).score,0)
 await run(1,'delete',{id});assert.equal(await detail(6,quote),undefined)
})
test('Host counted once, concurrent last place, confirmations and linked mode',async()=>{
 const {id}=await scene(1,'create',plan);assert.ok(id)
 const {used,total,wall,revision}=await first(2,id)
 assert.equal(total-used,7)
 const attempts=await Promise.all(Array.from({length:8},(_,i)=>scene(2+i,'join',{id,revision})))
 assert.equal(attempts.filter(x=>x.ok).length,7)
 const wait=attempts.findIndex(x=>x.error==='full')+2;assert.ok(wait>=2)
 assert.equal((await detail(1,wall)).plan.used,10)
 assert.equal((await run(1,'reply',{id:wall,mode:'name',text:'Hi'})).error,'locked')
 assert.ok((await scene(wait,'wait',{id,revision})).ok)
 await scene(wait===2?3:2,'leave',{id})
 const offered=await first(wait,id)
 assert.ok(offered.offer);assert.equal(offered.held,1);assert.equal(offered.precise,undefined)
 assert.ok((await scene(wait,'join',{id,revision})).ok)
 assert.equal((await first(wait,id)).precise,plan.precise)
 assert.equal((await scene(1,'change',{...plan,id,revision,total:9})).error,'full')
 assert.equal((await scene(1,'feed',{gap:30})).items.length,0)
})
test('Approval, removal, expiry, cancellation and solo access',async()=>{
 const {id}=await scene(2,'create',{...plan,entry:'approval'})
 const {revision}=await first(3,id)
 for(const n of [3,4]){
  await scene(n,'join',{id,revision})
  assert.equal((await first(n,id)).precise,undefined)
  assert.equal((await scene(n,'chat',{id,text:'Hey'})).error,'denied')
  const {requests}=await first(2,id)
  assert.equal(requests.length,1)
  assert.ok((await scene(2,'approve',{id,ref:requests[0].ref,revision})).ok)
 }
 for(const n of [2,3,4])assert.ok((await scene(n,'solo',{id,on:true})).ok)
 assert.ok((await scene(3,'chat',{id,solo:true,text:'Hey'})).ok)
 const {roster,messages}=await first(2,id);assert.equal(messages.length,1)
 assert.ok((await scene(2,'kick',{id,ref:roster.find(x=>x.name==='@player3').ref})).ok)
 assert.equal((await first(3,id)).messages,undefined)
 assert.equal((await scene(3,'chat',{id,text:'No'})).error,'denied')
 await scene(2,'cancel',{id})
 assert.equal((await first(4,id)).precise,undefined)
 assert.equal((await scene(6,'join',{id,revision})).error,'stale')
})
test('Requests, denial before acceptance, hidden confessions, revocation',async()=>{
 const {id}=await run(8,'post',{text:'Coding?',requests:true})
 assert.ok((await run(9,'request',{id,mode:'alias',kind:'chat'})).ok)
 const [item]=(await run(8,'inbox')).items
 assert.equal((await run(9,'send',{id:item.id,text:'Hi'})).error,'denied')
 await run(8,'respond',{id:item.id,kind:'accepted'})
 assert.ok((await run(9,'send',{id:item.id,text:'Hello'})).ok)
 assert.equal((await run(8,'inbox',{id:item.id})).items[0].messages[0].text,'Hello')
 await run(8,'blockPair',{id:item.id});assert.deepEqual((await run(9,'inbox')).items,[])
 const secret=await run(7,'post',{text:'Quiet',topic:'Confession',requests:true})
 assert.equal((await run(8,'request',{id:secret.id,kind:'chat',mode:'alias'})).error,'denied')
 assert.equal((await run(8,'post',{text:'No',ref:secret.id})).error,'unavailable')
})

test("Instant start checks age, review holds, duplicate submits and consent before going live",async()=>{
 const n=12, call=(op,p={})=>rpc(db)(n,op,p,'rv'),images=[]
 for(let k=0;k<3;k++){
  const id=crypto.randomUUID()
  await db.query('insert into storage.objects values($1,$2)', ['ah-rendezvous',uid(n)+'/'+id+'.webp'])
  images.push((await call('upload',{asset:id,digest:id})).asset)
 }
 const details={age:22,images,prompt:'Drink',prompt2:'Game',answer:'Tea',answer2:'Football',intent:'Dating',shareIntro:false,low:18,high:120,programme:'',year:'',goal:'',answers:[{id:'rv3-01-01',answer:'Tea',text:'Drink'},{id:'rv3-01-02',answer:'Football',text:'Game'}],bio:'Hi',name:'Test',gender:'Man',interests:['Music','Books'],seeking:['Woman'],shared:true,visibility:{}}
 const data={instant:true,details,consent:true}
 assert.equal((await call('submit',{...data,consent:false})).error,'invalid')
 assert.equal((await call('submit',{...data,details:{...details,age:17}})).error,'invalid')
 assert.equal((await call('submit',{...data,details:{...details,answers:[]}})).error,'invalid')
 await db.query('insert into sz.holds(uid,reason) values ($1,$2)',[uid(n),'Test'])
 assert.equal((await call('submit',data)).error,'denied')
 await db.query('delete from sz.holds where uid=$1',[uid(n)])
 const send={...data,token:crypto.randomUUID()}
 assert.ok((await call('submit',send)).ok)
 const state=await call('read')
 assert.ok(state.active&&state.approved)
 await call('submit',send)
 assert.equal((await call('read')).revision,state.revision)
})

test('Verified society surveys check authority and branching, never disclose individual text',async()=>{
 const org=crypto.randomUUID()
 await db.query("insert into after_hours_private.scene_societies(id,name,verified) values ($1,'Synthetic team',true)",[org])
 await db.query("insert into after_hours_private.scene_admins values($1,$2)",[org,uid(13)])
 const args={...plan,link:false,society:org,mode:'name'}
 assert.equal((await scene(14,'create',args)).error,'denied')
 const {id}=await scene(13,'create',args)
 assert.ok(id)
 const {revision}=await first(14,id)
 assert.ok((await scene(14,'join',{id,revision})).ok)
 const questions=[{title:'Which?',type:'choice',options:['A','B']},{title:'Reason',type:'text',after:'A'}]
 assert.equal((await scene(14,'makeForm',{id,kind:'survey',questions})).error,'denied')
 assert.ok((await scene(13,'makeForm',{id,kind:'survey',questions})).ok)
 const ref=(await scene(14,'forms',{id})).items[0].id
 assert.equal((await scene(14,'submitForm',{id,ref,answers:['B','Extra']})).error,'invalid')
 assert.ok((await scene(14,'submitForm',{id,ref,answers:['A','Private detail']})).ok)
 const result=await scene(13,'forms',{id})
 assert.deepEqual(result.items[0].totals,[null,null])
 assert.equal(JSON.stringify(result).includes('Private detail'),false)
 assert.equal((await scene(12,'forms',{id})).error,'denied')
})
