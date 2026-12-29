import test,{before,after} from 'node:test'
import assert from 'node:assert/strict'
import {campus,rpc,uid} from './pilot17.mjs'
let db,call
before(async()=>{db=await campus();call=rpc(db)})
after(()=>db?.close())
async function media(n,area='market'){
 const id=crypto.randomUUID()
 await db.query("insert into storage.objects values($1,$2),($1,$3)",[area==='market'?'ah-market':'ah-rendezvous',uid(n)+'/'+id+'.webp',uid(n)+'/'+id+'-thumb.webp'])
 return (await call(n,'upload',{asset:id,digest:id},area)).asset
}
const sale=async(n=1,opts={})=>call(n,'publish',{details:{title:'Lamp',description:'Good',category:'Tech',condition:'good',images:[await media(n)],askEach:65000,negotiable:true,...opts}})
const rv=(n,op,p)=>call(n,op,p,'rv')
test('M17 service-only grants and existing campus restrictions',async()=>{
 for(const r of ['anon','authenticated','service_role']){
  await db.exec('set role '+r)
  try{
   await assert.rejects(db.query('select * from ah17.messages'),{code:'42501'})
   if(r!=='service_role')await assert.rejects(call(1,'read'),{code:'42501'})
   else assert.deepEqual((await call(1,'read')).items,[])
  }finally{await db.exec('reset role')}
 }
 await db.exec("update after_hours_private.pilot set expires_at=now() where email='case16@nsut.ac.in'")
 assert.equal((await call(16,'read')).error,'denied')
 assert.equal((await rv(16,'read')).error,'denied')
})
test('Buyer and seller commit exactly one deal, cancel, reopen and keep prices private',async()=>{
 await call(2,'watch',{filters:{q:'lamp'}})
 const l=await sale(),{ref,rev}=l
 assert.ok(ref);assert.equal(l.state,'active')
 assert.equal((await call(2,'saved')).hits.length,1)
 await call(2,'save',{ref,on:true});assert.equal((await call(2,'saved')).items.length,1)
 assert.equal((await call(2,'detail',{ref})).item.title,'Lamp')
 assert.ok((await call(2,'image',{ref,rev,slot:1})).path)
 assert.equal((await call(1,'read')).items.length,0)
 const {thread}=await call(2,'start',{ref}),other=(await call(3,'start',{ref})).thread
 const a={thread,rev},b={thread:other,rev}
 assert.ok((await call(4,'chat',a)).error)
 const token=crypto.randomUUID()
 const msg={thread,text:'Hello',token}
 assert.ok((await call(2,'send',msg)).ok)
 assert.ok((await call(2,'send',msg)).ok)
 assert.equal((await call(2,'send',{...msg,text:'changed'})).error,'replay')
 assert.equal((await call(1,'chat',a)).messages.length,1)
 assert.equal((await call(1,'inbox')).rooms.length,2)
 await call(1,'share',{thread,consent:true})
 assert.equal((await call(2,'chat',a)).peer,'Student1')
 assert.notEqual((await call(3,'chat',b)).peer,'Student1')
 await call(2,'offer',{...a,price:50000})
 await call(3,'offer',{...b,price:59000})
 const id=async(n,x)=>(await call(n,'chat',x)).offer.id
 const o=await id(1,a),competitor=await id(1,b)
 assert.ok((await call(2,'accept',{...a,offer:o})).error)
 await call(1,'counter',{...a,offer:o,price:57500})
 assert.ok((await call(1,'accept',{...a,offer:o})).error)
 assert.ok((await call(2,'accept',{...a,offer:await id(2,a)})).ok)
 assert.ok((await call(1,'accept',{...b,offer:competitor})).error)
 const outsider=await call(3,'chat',b)
 assert.equal(outsider.listing.ask,65000);assert.equal(outsider.agreed,null)
 assert.equal(outsider.offer,null);assert.equal((await call(2,'chat',a)).agreed,57500)
 assert.ok((await call(2,'cancel',{thread,rev:2})).ok)
 assert.ok((await call(1,'reopen',{ref,rev:3})).ok)
 await call(2,'offer',{thread,rev:4,price:50500})
 await call(1,'accept',{thread,rev:4,offer:await id(1,a)})
 assert.ok((await call(2,'sold',{thread,rev:5,settled:true})).error)
 assert.ok((await call(1,'sold',{thread,rev:5,settled:true})).ok)
 assert.equal((await call(3,'chat',b)).listing.state,'sold')
 assert.ok((await call(3,'send',{thread:other,text:'no'})).error)
 assert.equal((await call(2,'saved')).items.length,0)
})
test('Fixed price, flagged inventory, independent block, conflicting and expired reviewer',async()=>{
 const {ref,rev}=await sale(1,{negotiable:false})
 const {thread}=await call(2,'start',{ref})
 assert.ok((await call(2,'offer',{thread,rev,price:1})).error)
 assert.ok((await call(1,'offer',{thread,rev,price:65000})).ok)
 const offer=(await call(2,'chat',{thread})).offer.id
 assert.ok((await call(2,'counter',{thread,rev,offer,price:63000})).error)
 await call(2,'decline',{thread,rev,offer})
 await call(2,'report',{thread,reason:'Spam',block:true,text:'test@example.com'})
 assert.ok((await call(1,'chat',{thread})).error)
 assert.equal((await call(3,'read')).items.length,0)
 assert.ok((await call(3,'review')).error)
 await db.exec(`insert into ah_staff.owner(uid) values('${uid(5)}');insert into after_hours_private.moderators values('${uid(5)}',now()+interval '1 hour');insert into ah_staff.administrators values('${uid(5)}',now()+interval '1 hour')`)
 const queue=await call(5,'review')
 assert.equal(queue.items.length,1)
 assert.ok(!JSON.stringify(queue).includes('test@example.com'))
 const vote={ref,rev:2,keep:false,reason:'Spam'}
 assert.ok((await call(5,'vote',vote)).ok)
 assert.ok((await call(5,'vote',vote)).error)
 assert.equal((await call(1,'mine')).items.find(i=>i.ref===ref).state,'review')
 await db.exec('update ah_staff.administrators set expires=now()')
 assert.ok((await call(5,'review')).error)
})
test('Tickets require official terms, exact class, bundle cap and unexpired cutoff',async()=>{
 const details={title:'Echo',category:'Tickets',city:'Delhi',issuer:'Issuer',date:'2030-01-01',entry:'General',transfer:'Issuer app',confirmed:true,images:[],quantity:2,faceEach:50000,askEach:45000}
 assert.equal((await call(1,'publish',{details})).state,'review')
 await db.exec("insert into ah17.ticket_rules values('Issuer','Echo','2030-01-01','Delhi','Issuer app','General',true,50000,null)")
 const l=await call(1,'publish',{details})
 assert.equal((await call(3,'detail',l)).item.ask,90000)
 assert.ok((await call(1,'publish',{details:{...details,askEach:50001}})).error)
 await db.exec("update ah17.ticket_rules set cutoff=now()")
 assert.ok((await call(3,'start',l)).error)
})
test('Rendezvous anonymity, snapshot consent, reaction toggles, unmatch and hidden quota',async()=>{
 for(let n=6;n<=9;n++){
  const images=await Promise.all([1,2,3].map(()=>media(n,'rv')))
  const details={name:'Sample'+n,images,age:22,gender:'Man',seeking:['Man'],intent:'Dating',low:18,high:120,programme:'',goal:'',year:'',prompt:'Green flag',answer:'Chai',prompt2:'Metro',answer2:'Next stop',shareIntro:false,interests:['Chess'],visibility:{age:false}}
  const {version}=await rv(n,'draft',{details})
  assert.ok((await rv(n,'submit',{details,version,consent:true})).ok)
  assert.equal((await rv(n,'read')).approved,false)
  await db.query("update after_hours_private.rv_profiles set approved=true,ref=$1 where uid=$1",[uid(n)])
 }
 const {cards,remaining}=await rv(6,'read')
 assert.equal(remaining,undefined);assert.equal(cards[0].name,undefined);assert.equal(cards[0].age,undefined)
 assert.ok((await rv(6,'reply',{...cards[0],kind:'prompt',slot:1,text:'Hi!'})).ok)
 const inbox=await rv(7,'inbox')
 assert.equal(inbox.matches.length,0);assert.equal(inbox.replies.length,1)
 assert.deepEqual(Object.keys(inbox.replies[0]).sort(),['body','ref','target'])
 assert.deepEqual(Object.keys(inbox.replies[0].target).sort(),['answer','emoji','kind','text'])
 const {ref}=inbox.replies[0]
 assert.ok((await rv(8,'acceptReply',{ref})).error)
 const {thread}=await rv(7,'acceptReply',{ref})
 assert.ok(thread);assert.ok((await rv(7,'removeReply',{ref})).error)
 const chat=await rv(7,'chat',{thread})
 assert.ok(chat.viaReply);assert.equal(chat.messages[0].quote.answer,'Chai')
 const seq=chat.messages[0].seq
 await rv(7,'react',{thread,seq,on:true})
 assert.equal((await rv(6,'chat',{thread})).messages[0].heart,true)
 await rv(7,'react',{thread,seq,on:false})
 await rv(7,'send',{thread,text:'Hello'})
 assert.equal((await rv(6,'chat',{thread})).messages.length,2)
 await rv(6,'unmatch',{thread});assert.ok((await rv(7,'chat',{thread})).error)
 await rv(6,'like',(await rv(6,'read')).cards[0])
 assert.ok((await rv(8,'like',(await rv(8,'read')).cards[0])).thread)
})
test('Retirement never deletes an attached draft, a published photo or a fresh upload',async()=>{
 const n=10, [stale,active,held]=await Promise.all([media(n),media(n),media(n)])
 await db.exec("update ah17.assets set created=now()-interval '3 days' where owner_id='"+uid(n)+"'")
 const fresh=await media(n)
 const data={title:'Draft',category:'Books',images:[held]}
 const draft=await call(n,'draft',{details:data})
 await call(n,'publish',{details:{...data,images:[active],askEach:23000}})
 const retire=async(ids=[])=>(await db.query("select public.ah_v3_retire($1,'market',$2::uuid[]) r",[uid(n),ids])).rows[0].r
 assert.deepEqual((await retire()).map(r=>r.id),[stale])
 assert.deepEqual(await retire([stale]),[])
 for(const asset of [active,held,fresh])assert.ok((await call(n,'image',{asset})).path)
 assert.ok((await call(n,'delete',draft)).ok)
 assert.deepEqual((await retire()).map(r=>r.id),[held])
 assert.ok(!(await call(n,'image',{asset:held})).path)
 await db.exec('set role authenticated')
 try{await assert.rejects(retire(),{code:'42501'})}finally{await db.exec('reset role')}
})
test('Replayed acceptance, stale quotes, cross-feature threads and incremental chat',async()=>{
 const l=await sale(10),{thread}=await call(12,'start',l)
 assert.ok((await rv(12,'chat',{thread})).error)
 await call(12,'offer',{thread,price:30000,rev:l.rev})
 const q=await call(10,'chat',{thread}),offer=q.offer.id
 const p={thread,rev:l.rev,offer,token:crypto.randomUUID()}
 assert.ok((await call(10,'accept',p)).ok)
 assert.ok((await call(10,'accept',p)).ok)
 assert.ok((await call(10,'receipt',{token:p.token,operation:'accept'})).ok)
 assert.equal((await call(10,'chat',{thread,after:q.messages[0].seq})).messages.length,1)
 assert.ok((await call(12,'cancel',{thread,rev:2})).ok)
 assert.ok((await call(10,'reopen',{ref:l.ref,rev:3})).ok)
 assert.ok((await call(10,'accept',{thread,rev:4,offer})).error)
 assert.ok((await call(11,'block',{ref:l.ref})).ok)
 assert.ok((await call(11,'detail',l)).error)
 assert.ok(!(await call(11,'image',{ref:l.ref,rev:4,slot:1})).path)
})
test('Removed intros stay anonymous even across a legacy match attempt, pause and quota rollover',async()=>{
 const card=(await rv(9,'read')).cards[0]
 const other=Number(card.ref.slice(-2))
 await rv(9,'reply',{...card,kind:'photo',slot:1,text:'Hi'})
 const {ref}=(await rv(other,'inbox')).replies[0]
 const {revision}=await rv(9,'read')
 assert.ok((await rv(9,'pause',{revision})).ok)
 assert.equal((await rv(other,'inbox')).replies.length,0)
 assert.ok((await rv(other,'acceptReply',{ref})).error)
 assert.ok((await rv(9,'activate',{revision,consent:true})).ok)
 assert.ok((await rv(other,'removeReply',{ref})).ok)
 assert.ok((await rv(other,'acceptReply',{ref})).error)
 assert.equal((await db.query('insert into after_hours_private.rv_threads(lo,hi) values($1,$2) returning id',[uid(other),uid(9)])).rows.length,0)
 for(const k of [1,2,3,4,5,10,11,12,13]){
  await db.query("insert into after_hours_private.rv_actions(actor,target,kind,day_ist) values($1,$2,'like',(now() at time zone 'Asia/Kolkata')::date)",[uid(9),uid(k)])
 }
 const target=(await rv(9,'read')).cards[0]
 assert.equal((await rv(9,'like',target)).error,'limit')
 await db.query("update after_hours_private.rv_actions set day_ist=day_ist-1 where actor=$1",[uid(9)])
 assert.ok((await rv(9,'like',target)).ok)
})

test('M16.1 upgrade keeps legacy photos and answers and requires consent before removing filters',async()=>{
 const old=await campus({legacy:true})
 try{
  const {readFile}=await import('node:fs/promises')
  const details={name:'Legacy',age:22,intent:'Dating',gender:'Woman',seeking:['Man'],low:21,high:23,year:'2027',programme:'Biotechnology',goal:'',
   prompt:'A perfect Sunday',answer:'Tea and books',prompt2:'My ideal first date',answer2:'A long walk',shareIntro:false}
  const photos=[1,2,3].map(i=>uid(1)+'/'+uid(i)+'.webp')
  await old.query('insert into after_hours_private.rv_profiles(uid,details,photos,approved,active) values($1,$2::jsonb,$3,true,true)',[uid(1),JSON.stringify(details),photos])
  await old.exec(await readFile(new URL('../supabase/migrations/20261229000100_afterhours_v3.sql',import.meta.url),'utf8'))
  const op=(name,p)=>rpc(old)(1,name,p,'rv')
  const me=await op('read')
  assert.equal(me.details.answers[0].answer,details.answer)
  assert.equal(me.details.answers[1].text,details.prompt2)
  assert.equal(me.details.images.length,3)
  for(const [i,asset] of me.details.images.entries())assert.equal((await op('image',{asset})).path,photos[i])
  const edit={revision:me.revision,consent:true,details:{...me.details,low:18,high:120,programme:'',year:''}}
  const {version}=await op('draft',edit)
  assert.ok(version)
  assert.equal((await op('read')).details.low,21)
  assert.equal((await op('submit',{...edit,version})).error,'consent')
  assert.ok((await op('submit',{...edit,version,broaden:true})).ok)
  assert.equal((await op('read')).approved,false)
 }finally{await old.close()}
})
test('Saved ticket alerts deduplicate, then disappear at cutoff. Cross-campus and suspended access fails.',async()=>{
 const d={title:'Music Night',category:'Tickets',city:'Delhi',issuer:'Fixture',date:'2031-10-12',entry:'General',transfer:'Issuer app',confirmed:true,images:[],quantity:2,faceEach:50000,askEach:45000}
 await db.exec("insert into ah17.ticket_rules values('Fixture','Music Night','2031-10-12','Delhi','Issuer app','General',true,50000,null)")
 for(let i=0;i<2;i++)await call(14,'watch',{filters:{q:'Music Night'}})
 const l=await call(13,'publish',{details:d})
 assert.equal(l.state,'active')
 const alerts=await call(14,'saved')
 assert.equal(alerts.watches.length,1)
 assert.equal(alerts.hits.length,1)
 await db.exec("update ah17.ticket_rules set cutoff=now() where issuer='Fixture'")
 assert.equal((await call(14,'saved')).hits.length,0)
 assert.ok((await call(14,'detail',l)).error)
 await assert.rejects(db.query("update auth.users set email='outsider@other.invalid' where id=$1",[uid(14)]),/Email changes disabled/)
 await assert.rejects(db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'outsider@other.invalid',now())",[uid(17)]),/Staging access denied/)
 assert.equal((await call(17,'read')).error,'denied')
 await db.query("update auth.users set banned_until=now()+interval '1 hour' where id=$1",[uid(15)])
 assert.equal((await call(15,'read')).error,'denied')
 assert.equal((await rv(15,'inbox')).error,'denied')
})
