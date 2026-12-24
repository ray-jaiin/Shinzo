import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const table = "after_hours_private.student_domains";
const migration = async name => db.exec(await readFile(
  new URL("../supabase/migrations/" + name + ".sql", import.meta.url), "utf8"
));
const allowed = async domain => (await db.query(
  "select after_hours_private.domain_allowed($1) as ok", [domain]
)).rows[0].ok;

before(async () => {
  await db.exec("create role anon; create role authenticated;");
  await migration("20261222000100_access_foundation");
  assert.equal(await allowed("nsut.ac.in"), false);
  await migration("20261222000200_confirmed_domain");
});
after(async () => db.close());

test("only exact enabled domains are allowed", async () => {
  assert.equal(await allowed("NSUT.AC.IN"), true);
  for (const value of [null, "", "nsut.ac.in.", "sub.nsut.ac.in", "nsut.ac.in.invalid", "xnsut.ac.in", "@nsut.ac.in"])
    assert.equal(await allowed(value), false);
  await db.exec("begin");
  try {
    await db.exec("update " + table + " set enabled=false");
    assert.equal(await allowed("nsut.ac.in"), false);
  } finally { await db.exec("rollback"); }
});

for (const role of ["anon", "authenticated"]) {
  test(role + " cannot read configuration or call the helper", async () => {
    await db.exec("set role " + role);
    try {
      await assert.rejects(db.query("select * from " + table), {code:"42501"});
      await assert.rejects(allowed("nsut.ac.in"), {code:"42501"});
    } finally { await db.exec("reset role"); }
  });
  test(role + " RLS survives accidental access grants", async () => {
    await db.exec(`begin;
      grant usage on schema after_hours_private to ${role};
      grant select, insert, update, delete on ${table} to ${role};
      create policy accidental on ${table} for all using (true) with check (true);
      set local role ${role};`);
    try {
      assert.deepEqual((await db.query("select * from " + table)).rows, []);
      assert.equal((await db.query("update " + table + " set enabled=false")).affectedRows, 0);
      assert.equal((await db.query("delete from " + table)).affectedRows, 0);
      await assert.rejects(db.query("insert into " + table + " (domain) values ('blocked.invalid')"), {code:"42501"});
    } finally { await db.exec("rollback"); }
  });
}

// Isolated role fixtures model the Auth/Storage schema contracts in embedded Postgres.
// These rows never enter a Supabase project or the application.
test("pilot, profile and storage RLS isolate two sessions and enforce revocation", async()=>{
  await db.exec(`
    create role service_role bypassrls;
    create schema auth;
    create schema storage;
    create table auth.users(id uuid primary key, email text unique, email_confirmed_at timestamptz,
      deleted_at timestamptz, banned_until timestamptz);
    create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz);
    create function auth.uid() returns uuid stable language sql as $$
      select current_setting('test.subject')::uuid $$;
    create function auth.jwt() returns jsonb stable language sql as $$
      select jsonb_build_object('session_id',current_setting('test.subject')) $$;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(bucket_id text,name text);
    alter table storage.objects enable row level security;
    grant usage on schema auth,storage to authenticated,anon;
    grant all on storage.objects to authenticated,anon;
    create policy extra on storage.objects for all using(true) with check(true);
  `);
  await migration("20261222000300_staging");
  await migration("20261222000400_profiles");
  const a="00000000-0000-4000-8000-000000000001",b="00000000-0000-4000-8000-000000000002";
  await assert.rejects(db.exec(`insert into auth.users(id,email) values('${a}','unapproved@nsut.ac.in')`));
  for (const [id,n] of [[a,1],[b,2]]) {
    await db.exec(`insert into after_hours_private.pilot(email,adult_checked,student_checked,expires_at)
      values('case${n}@nsut.ac.in',true,true,now()+interval '1 hour');
      insert into auth.users(id,email,email_confirmed_at) values('${id}','case${n}@nsut.ac.in',now());
      insert into auth.sessions values('${id}','${id}',null);
      insert into storage.objects values('ah-portraits','${id}/portrait.webp');
      set test.subject='${id}';set role authenticated;
      insert into public.ah_profiles(user_id) values('${id}'); reset role;`);
  }
  await db.exec(`set test.subject='${a}'; set role authenticated`);
  assert.deepEqual((await db.query("select user_id from public.ah_profiles")).rows,[{user_id:a}]);
  assert.equal((await db.query(`update public.ah_profiles set bio='blocked' where user_id='${b}'`)).affectedRows,0);
  await assert.rejects(db.query(`update public.ah_profiles set user_id='${b}'`),{code:"42501"});
  assert.deepEqual((await db.query("select name from storage.objects")).rows,[{name:a+"/portrait.webp"}]);
  await assert.rejects(db.query("insert into storage.objects values('ah-portraits','x')"),{code:"42501"});
  await assert.rejects(db.query("select * from after_hours_private.pilot"),{code:"42501"});
  await assert.rejects(db.query("select public.ah_attempt('case1@nsut.ac.in',true)"),{code:"42501"});
  await db.exec("reset role;set role anon");
  await assert.rejects(db.query("select * from public.ah_profiles"),{code:"42501"});
  assert.deepEqual((await db.query("select * from storage.objects")).rows,[]);
  await db.exec("reset role");
  for (const change of ["update auth.users set email_confirmed_at=null","update after_hours_private.pilot set adult_checked=false",
    "update after_hours_private.pilot set student_checked=false","update after_hours_private.pilot set expires_at=now()",
    "update auth.users set banned_until=now()+interval '1 hour'","delete from auth.sessions"]) {
    await db.exec("begin;"+change+";set local role authenticated");
    assert.deepEqual((await db.query("select * from public.ah_profiles")).rows,[]);
    assert.deepEqual((await db.query("select * from storage.objects")).rows,[]);
    await db.exec("rollback");
  }
});

test("Rendezvous consent, bilateral filters, privacy, blocks, daily cap and rollover",async()=>{
  await migration("20261223074548_rendezvous");
  await db.exec("set role authenticated");
  await assert.rejects(db.exec("select * from after_hours_private.rv_actions"),{code:"42501"});
  await assert.rejects(db.exec("select public.ah_rendezvous(null,'read','{}')"),{code:"42501"});
  await db.exec("reset role");
  const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
  const call=async(n,op="read",v={})=>(await db.query("select public.ah_rendezvous($1,$2,$3::jsonb) as result",
    [id(n),op,JSON.stringify(v)])).rows[0].result;
  const details={age:22,gender:"Man",seeking:["Man"],low:18,high:40,programme:"",year:"",goal:"",intent:"Dating"};
  const setup=async n=>{
    if(n>2)await db.exec(`insert into after_hours_private.pilot(email,adult_checked,student_checked,expires_at)
      values('case${n}@nsut.ac.in',true,true,now()+interval '1 hour');
      insert into auth.users(id,email,email_confirmed_at) values('${id(n)}','case${n}@nsut.ac.in',now());
      insert into public.ah_profiles(user_id) values('${id(n)}');`);
    await db.exec(`update public.ah_profiles set complete=true,display_name='Test',programme='Biotechnology',graduation_year=2027 where user_id='${id(n)}'`);
    await call(n,"save",details);
    await call(n,"photo",{slot:1,file:"a"});
    await assert.rejects(call(n,"activate"));
    await call(n,"photo",{slot:2,file:"b"});
    await call(n,"activate");
  };
  await setup(1);await setup(2);
  assert.equal((await call(1)).card,undefined);
  await db.exec("update after_hours_private.rv_profiles set approved=true");
  await call(2,"save",{...details,low:25});
  assert.equal((await call(1)).card,undefined);
  await call(2,"save",details);
  const card=(await call(1)).card;
  assert.deepEqual(Object.keys(card).sort(),["programme","ref","year"]);
  const before=await call(2);
  assert.equal((await call(1,"like",card)).ok,true);
  assert.deepEqual(await call(2),before);
  assert.equal((await call(1,"like",card)).unavailable,true);
  await call(1,"pause");assert.equal((await call(2)).card,undefined);
  await call(1,"activate");assert.equal((await call(1)).remaining,9);
  for(let n=3;n<=15;n++)await setup(n);
  await db.exec("update after_hours_private.rv_profiles set approved=true");
  for(let n=1;n<10;n++)assert.equal((await call(1,"like",(await call(1)).card)).ok,true);
  assert.equal((await call(1,"like",(await call(1)).card)).limit,true);
  await db.exec("update after_hours_private.rv_actions set day_ist=day_ist-1");
  assert.equal((await call(1)).remaining,10);
  for(const op of ["block","report","pass"]){
    const c=(await call(1)).card;
    assert.equal((await call(1,op,c)).ok,true);
    assert.equal((await call(1,"view",{ref:c.ref,slot:1})).unavailable,true);
  }
  await call(1,"photo",{slot:1,file:"new"});
  assert.equal((await call(1)).active,false);
  assert.equal((await call(1)).approved,false);
});

test("Discovery hides stale cards, honors both directions of blocks and enforces IST pass expiry",async()=>{
  await db.exec("begin");
  try{
    await db.exec(`delete from after_hours_private.rv_actions;
      update after_hours_private.rv_profiles set active=true, approved=true;
      update after_hours_private.rv_profiles set active=false where uid not in
        (select id from auth.users where email in ('case1@nsut.ac.in','case2@nsut.ac.in'));`);
    const call=async(n,op="read",args={})=>(await db.query(
      "select public.ah_rendezvous(id,$2,$3::jsonb) as result from auth.users where email=$1",
      ["case"+n+"@nsut.ac.in",op,JSON.stringify(args)])).rows[0].result;
    const first=(await call(1)).card;
    const reverse=(await call(2)).card;
    assert.ok(first&&reverse);assert.notEqual(first.ref,reverse.ref);
    assert.equal((await call(1,"view",{...first,slot:2})).path,"b");
    await call(2,"pause");
    assert.equal((await call(1,"view",{...first,slot:2})).unavailable,true);
    assert.equal((await call(1,"like",first)).unavailable,true);
    await call(2,"activate");
    await call(1,"pass",first);
    assert.equal((await call(1)).card,undefined);
    assert.deepEqual((await call(2)).card,reverse);
    await db.exec("update after_hours_private.rv_actions set day_ist=day_ist-1 where kind='pass'");
    assert.deepEqual((await call(1)).card,first);
    for(const kind of ["report","block"]){
      await call(2,kind,{...reverse,reason:"Harassment"});
      assert.equal((await call(1)).card,undefined);
      assert.equal((await call(2)).card,undefined);
      assert.equal((await call(1,"view",{...first,slot:1})).unavailable,true);
      await db.exec("delete from after_hours_private.rv_actions");
    }
    await db.exec("update after_hours_private.pilot set expires_at=now() where email='case2@nsut.ac.in'");
    assert.equal((await call(1)).card,undefined);
    await assert.rejects(call(2),/Not eligible/);
  }finally{await db.exec("rollback")}
});
test("Storage fences dating objects from signed-in clients and anonymous roles",async()=>{
  await db.exec("insert into storage.objects values ('ah-rendezvous','fixture.webp')");
  for(const role of ["anon","authenticated"]){
    await db.exec("set role "+role);
    try{
      assert.deepEqual((await db.query("select name from storage.objects where bucket_id='ah-rendezvous'")).rows,[]);
      await assert.rejects(db.exec("insert into storage.objects values ('ah-rendezvous','another.webp')"),{code:"42501"});
      await assert.rejects(db.exec("select * from after_hours_private.rv_profiles"),{code:"42501"});
    }finally{await db.exec("reset role")}
  }
});

test("M6 preserves drafts, enforces consent, isolates replies and revokes chat",async()=>{
  await migration("20261223160553_rendezvous_conversations");
  const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
  const call=async(n,op="read",args={})=>(await db.query(
    "select public.ah_rendezvous($1,$2,$3::jsonb) as result",[id(n),op,JSON.stringify(args)])).rows[0].result;
  const details={...(await call(1)).details,name:"Mira Test",prompt:"A perfect Sunday",answer:"Old Delhi",
    prompt2:"My latest obsession",answer2:"Film",interests:["Music","Chai"],shareIntro:true,bio:"Private",songs:["one"]};
  assert.deepEqual((await call(1)).photos,[true,true,false]);
  assert.equal((await call(1,"own",{slot:1})).path,"new");
  const activate=async n=>call(n,"activate",{consent:true,revision:(await call(n)).revision});
  assert.ok((await activate(1)).unavailable);
  await db.exec("delete from after_hours_private.rv_actions");
  for(const n of [1,2,3]){
    await call(n,"save",{...details,shareIntro:n!==2});
    assert.ok((await activate(n)).unavailable);
    await call(n,"photo",{slot:3,file:"c",digest:"c"});
    assert.ok((await call(n,"photo",{slot:2,file:"c2",digest:"c"})).duplicate);
    assert.ok((await call(n,"activate",{revision:(await call(n)).revision})).unavailable);
    if(n!==3)assert.ok((await activate(n)).ok);
  }
  assert.equal((await call(1)).card,null);
  await db.exec("update after_hours_private.rv_profiles set approved=true where active");
  const first=(await call(1)).card,reverse=(await call(2)).card;
  assert.equal(first.first,undefined);assert.equal(first.age,undefined);
  assert.equal(reverse.first,"Mira");assert.equal(reverse.bio,undefined);assert.equal(reverse.name,undefined);
  assert.equal((await call(1,"view",{...first,slot:3})).path,"c");
  const before=await call(2);
  assert.ok((await call(1,"like",{...first,revision:id(8)})).unavailable);
  await assert.rejects(call(1,"save",{age:23}),/Update the app/);
  assert.ok((await call(1,"own",{slot:1,revision:id(8)})).unavailable);
  assert.equal((await call(1,"like",{...first,subject:"prompt2",note:"Old cameras?"})).thread,null);
  assert.deepEqual(await call(2),before);assert.deepEqual(await call(2,"inbox"),{matches:[]});
  assert.equal((await call(1)).remaining,9);
  assert.ok((await call(1,"like",first)).unavailable);
  const {thread}=await call(2,"like",{...reverse,subject:"photo3",note:"Where was this?"});
  assert.ok(thread);assert.ok((await call(2,"like",reverse)).unavailable);
  assert.equal((await call(1,"inbox")).matches.length,1);
  const chat=await call(1,"chat",{thread});
  assert.deepEqual(chat.messages.map(m=>[m.subject,m.mine]),[["prompt2",true],["photo3",false]]);
  assert.equal(chat.profile.name,"Mira Test");assert.equal(chat.profile.seeking,undefined);
  assert.equal((await call(1,"portrait",{thread,revision:first.revision,slot:2})).path,"b");
  for(const op of ["chat","send","portrait","block","unmatch","clear","seen"])
    assert.ok((await call(3,op,{thread,slot:1,token:id(3),text:"invalid"})).unavailable);
  for(let i=0;i<2;i++)await call(1,"send",{thread,token:id(5),text:"Hi 👋"});
  assert.equal((await call(2,"chat",{thread})).messages.length,3);
  assert.ok((await call(2,"inbox")).matches[0].unread);
  await call(2,"seen",{thread,seq:3});
  assert.equal((await call(2,"inbox")).matches[0].unread,false);
  await call(2,"clear",{thread});
  assert.equal((await call(2,"chat",{thread})).messages.length,0);
  assert.equal((await call(1,"chat",{thread})).messages.length,3);
  await call(1,"pause");assert.ok((await call(2,"chat",{thread})).unavailable);
  await activate(1);
  await call(2,"save",{...details,answer2:"Different"});
  assert.ok((await call(1,"chat",{thread})).unavailable);
  await activate(2);await db.exec("update after_hours_private.rv_profiles set approved=true where active");
  assert.equal((await call(1,"chat",{thread})).messages[0].subject,"changed");
  for(const op of ["unmatch","report","block","expire"]){
    await db.exec("begin");
    try{
      if(op==="expire")await db.exec("update after_hours_private.pilot set expires_at=now() where email='case2@nsut.ac.in'");
      else assert.ok((await call(2,op,{thread,reason:"Harassment"})).ok);
      for(const verb of ["chat","portrait","send"])assert.ok((await call(1,verb,{thread,slot:1,token:id(8),text:"gone"})).unavailable);
      assert.deepEqual(await call(1,"inbox"),{matches:[]});
    }finally{await db.exec("rollback")}
  }
  for(const role of ["anon","authenticated"]){
    await db.exec("set role "+role);
    try{
      await assert.rejects(call(1,"chat",{thread}),{code:"42501"});
      for(const name of ["rv_open","rv_threads","rv_messages","rv_inbox","rv_live"])
        await assert.rejects(db.query("select * from after_hours_private."+name),{code:"42501"});
    }finally{await db.exec("reset role")}
  }
});

test("M6.1 only exposes selected details in discovery and chat",async()=>{
  await migration("20261223165246_rendezvous_visibility");
  for(let mask=0;mask<16;mask++){
    const visibility={age:!!(mask&1),height:!!(mask&2),branch:!!(mask&4),studyYear:!!(mask&8)};
    const data={age:21,height:180,studyYear:3,visibility,shareIntro:true};
    const result=await db.query("select after_hours_private.rv_visible_info($1::jsonb,'Demo') as visible",[JSON.stringify(data)]);
    assert.deepEqual(result.rows[0].visible,{
      ...(visibility.age?{age:21}:{}),...(visibility.height?{height:180}:{}),
      ...(visibility.branch?{programme:"Demo"}:{}),...(visibility.studyYear?{studyYear:3}:{})
    });
  }
  await db.exec("begin");
  try{
    await db.exec(`delete from after_hours_private.rv_actions;
      update after_hours_private.rv_profiles set details=details||
       '{"visibility":{"age":false,"height":true,"branch":false,"studyYear":false},"studyYear":4,"height":170,
         "captions":["Test","",""],"shareIntro":true}'::jsonb`);
    const who="00000000-0000-4000-8000-000000000001";
    const {rows:[{card,profile}]}=await db.query(`select public.ah_rendezvous($1,'read','{}')->'card' as card,
      public.ah_rendezvous($1,'chat',jsonb_build_object('thread',id))->'profile' as profile
      from after_hours_private.rv_threads limit 1`,[who]);
    for(const obj of [card,profile]){
      assert.equal(obj.height,170);assert.equal(obj.captions[0],"Test");
      for(const k of ["age","programme","year","studyYear","visibility"])assert.equal(k in obj,false);
    }
    assert.equal(card.first,"Mira");
    await assert.rejects(db.query("select public.ah_rendezvous($1,'save','{\"shareIntro\":true}')",[who]),/Update the app/);
  }finally{await db.exec("rollback")}
});

const uid=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const act=async(n,op,payload={})=>(await db.query("select public.ah_scene($1,$2,$3::jsonb) as data",[uid(n),op,JSON.stringify(payload)])).rows[0].data;
const at=async(n,id)=>(await act(n,"read",{id})).events?.[0];
const plan=(extra={})=>({title:"Cricket",place:"Pitch 2",body:"Bring a bat",category:"Sports",
 start:new Date(Date.now()+7200000).toISOString(),mode:"open",token:crypto.randomUUID(),...extra});
test("Scene protects access, idempotent RSVP totals, capacity, revisions and cancellation",async()=>{
 const migrationFile=(await readdir(new URL("../supabase/migrations/",import.meta.url))).find(x=>/^\d+_scene\.sql$/.test(x));
 await migration(migrationFile.slice(0,-4));
 for(const role of ["anon","authenticated"]){
  await db.exec("set role "+role);
  try{
   await assert.rejects(act(1,"read"),{code:"42501"});
   await assert.rejects(db.query("select * from after_hours_private.scene_events"),{code:"42501"});
   await assert.rejects(db.exec("insert into storage.objects values ('ah-scene','x')"),{code:"42501"});
  }finally{await db.exec("reset role")}
 }
 assert.equal((await act(99,"read")).error,"denied");
 assert.equal((await act(1,"create",plan({start:"2022-01-01"}))).error,"past");
 const fields=plan({capacity:1}),{id}=await act(1,"create",fields);
 assert.equal((await act(1,"create",fields)).id,id);
 const {revision}=await at(2,id),args={id,revision};
 for(const [choice,y,no] of [["yes",1,0],["yes",1,0],["no",0,1],["withdraw",0,0],["yes",1,0]]){
  assert.ok((await act(2,"respond",{...args,choice})).ok);
  const view=await at(1,id);assert.deepEqual([view.yes,view.no],[y,no]);
  assert.equal(view.requests,undefined);
 }
 assert.equal((await act(3,"respond",{...args,choice:"yes"})).error,"full");
 assert.equal((await act(2,"cancel",args)).error,"denied");
 assert.equal((await act(2,"edit",{...args,...plan()})).error,"denied");
 assert.ok((await act(1,"edit",{...args,...plan({title:"Cricket at six"})})).ok);
 assert.equal((await act(2,"respond",{...args,choice:"no"})).error,"changed");
 const edited=await at(1,id);assert.equal(edited.title,"Cricket at six");
 await act(1,"registration",{id,revision:edited.revision,closed:true});
 const closed=await at(1,id);assert.equal((await act(3,"respond",{id,revision:closed.revision,choice:"yes"})).error,"closed");
 await act(1,"cancel",{id,revision:closed.revision});
 const last=await at(2,id);assert.ok(last.cancelled);
 assert.equal((await act(2,"respond",{id,revision:last.revision,choice:"no"})).error,"ended");
});
test("Approval hides location, cover and discussion until accepted and again on withdrawal",async()=>{
 const {id}=await act(1,"create",plan({mode:"approval",media:"private.webp"}));
 const hidden=await at(2,id),a={id,revision:hidden.revision};
 for(const field of ["place","body","comments","requests"])assert.equal(field in hidden,false);
 assert.equal(hidden.image,false);assert.equal((await act(2,"image",a)).error,"unavailable");
 const msg={...a,token:crypto.randomUUID(),text:"Private message in discussion"};
 assert.equal((await act(2,"comment",msg)).error,"denied");
 await act(2,"respond",{...a,choice:"yes"});
 assert.equal((await at(2,id)).status,"pending");
 const view=await at(1,id);assert.equal(view.yes,1);assert.equal(view.going,0);
 const review={...a,ref:view.requests[0].ref,choice:"approved"};
 assert.equal((await act(3,"review",review)).error,"denied");
 assert.ok((await act(1,"review",review)).ok);
 assert.equal((await at(2,id)).place,"Pitch 2");assert.equal((await act(2,"image",a)).path,"private.webp");
 await act(2,"comment",msg);await act(2,"comment",msg);assert.equal((await at(1,id)).comments.length,1);
 await act(2,"respond",{...a,choice:"withdraw"});assert.equal((await at(2,id)).place,undefined);
 assert.equal((await act(1,"review",review)).error,"unavailable");
});
test("Individual invites, organiser rights, expired events, reports and bilateral blocks",async()=>{
 const {id}=await act(1,"create",plan({mode:"invite"}));
 const a={id,revision:(await at(1,id)).revision};
 assert.equal(await at(2,id),undefined);
 assert.ok((await act(1,"invite",{...a,ref:(await act(2,"code")).code})).ok);
 assert.equal((await at(2,id)).place,"Pitch 2");assert.equal(await at(3,id),undefined);
 await act(2,"respond",{...a,choice:"yes"});
 await act(1,"revoke",{...a,ref:(await at(1,id)).invites[0].ref});
 assert.equal(await at(2,id),undefined);assert.equal((await at(1,id)).yes,0);
 const society=uid(50);
 await db.exec(`insert into after_hours_private.scene_societies(id,name) values('${society}','Demo');
 insert into after_hours_private.scene_admins values('${society}','${uid(1)}')`);
 assert.equal((await act(1,"create",plan({society}))).error,"denied");
 await db.exec("update after_hours_private.scene_societies set verified=true");
 assert.equal((await act(2,"create",plan({society}))).error,"denied");
 const official=await act(1,"create",plan({society}));assert.equal((await at(2,official.id)).author,"Demo");
 await db.exec("delete from after_hours_private.scene_admins");assert.equal(await at(2,official.id),undefined);
 const x=await act(1,"create",plan());
 const ref={id:x.id,revision:(await at(2,x.id)).revision};
 await db.query("update after_hours_private.scene_events set starts=now()-interval '3 hours' where id=$1",[x.id]);
 assert.equal((await act(2,"respond",{...ref,choice:"yes"})).error,"ended");
 assert.ok((await act(2,"report",{...ref,reason:"Spam"})).ok);
 assert.ok((await act(2,"block",ref)).ok);assert.equal(await at(2,x.id),undefined);
 assert.equal(await at(1,(await act(2,"create",plan())).id),undefined);
});

const wall=async(n,op="read",payload={})=>(await db.query("select public.ah_wall($1,$2,$3::jsonb) as data",[uid(n),op,JSON.stringify(payload)])).rows[0].data;
const create=(text,extra={})=>({text,token:crypto.randomUUID(),...extra});
test("Wall denies browsers and unknown actors, stores one reversible vote and poll choice",async()=>{
 const file=(await readdir(new URL("../supabase/migrations/",import.meta.url))).find(x=>/^\d+_wall\.sql$/.test(x));
 await migration(file.slice(0,-4));
 for(const role of ["anon","authenticated"]){
  await db.exec("set role "+role);
  try{
   await assert.rejects(wall(1),{code:"42501"});
   await assert.rejects(db.query("select * from after_hours_private.wall_items"),{code:"42501"});
   await assert.rejects(db.exec("insert into storage.objects values ('ah-wall','x')"),{code:"42501"});
  }finally{await db.exec("reset role")}
 }
 assert.equal((await wall(99)).error,"denied");
 const input=create("Coffee?",{options:["Yes","No"]});
 const {id}=await wall(4,"post",input);
 assert.ok(id);assert.equal((await wall(4,"post",input)).id,id);
 assert.equal((await wall(4,"post",create("?",{options:["A","a"]}))).error,"invalid");
 const read=async n=>(await wall(n,"read",{id})).items[0];
 for(const op of ["poll","vote"])assert.equal((await wall(4,op,{id,value:1})).error,"own");
 for(const value of [1,1,-1,0]){
  await wall(5,"vote",{id,value});assert.equal((await read(4)).score,value);
  assert.equal((await read(4)).vote,0);assert.equal((await read(5)).vote,value);
 }
 for(const value of [1,2,2,0]){
  await wall(5,"poll",{id,value});assert.deepEqual((await read(4)).totals,[+(value===1),+(value===2)]);
  assert.equal((await read(4)).pick,0);assert.equal((await read(5)).pick,value);
 }
 assert.equal((await wall(5,"poll",{id,value:3})).error,"invalid");
 assert.equal((await wall(5,"delete",{id})).error,"denied");
 for(const k of ["email","author","token","uid","living","picture","bio","songs","user_id"])assert.equal(k in await read(5),false);
 await db.exec("set role service_role");try{assert.equal((await read(4)).id,id)}finally{await db.exec("reset role")}
});
test("Wall protects replies, optional photos and reports across hidden content, blocks and expiry",async()=>{
 const {id}=await wall(6,"post",create("Photo",{picture:"private.webp",attach:true}));
 assert.equal((await wall(7,"image",{id,kind:"image"})).path,"private.webp");
 assert.equal((await wall(7,"image",{id,kind:"avatar"})).error,"unavailable");
 await db.query("update public.ah_profiles set show_photo=true where user_id=$1",[uid(6)]);
 assert.equal((await wall(7,"image",{id,kind:"avatar"})).error,"unavailable");
 const payload=create("Where?",{id,attach:true});
 const c=await wall(6,"reply",payload);assert.ok(c.id);
 assert.equal((await wall(6,"reply",payload)).id,c.id);
 assert.match((await wall(7,"image",{id:c.id,kind:"avatar"})).path,/portrait.webp$/);
 await db.query("update public.ah_profiles set show_photo=false where user_id=$1",[uid(6)]);
 assert.equal((await wall(7,"image",{id:c.id,kind:"avatar"})).error,"unavailable");
 const child=await wall(7,"reply",create("Gate 2",{id:c.id}));
 assert.equal((await wall(6,"reply",create("Too deep",{id:child.id}))).error,"invalid");
 assert.equal((await wall(7,"read",{id})).items.length,3);
 await wall(8,"vote",{id:child.id,value:-1});
 assert.equal((await wall(6,"read",{id})).items.find(x=>x.id===child.id).score,-1);
 for(const kind of ["content","account","image"])assert.ok((await wall(7,"report",{id,kind,reason:"Spam"})).ok);
 await wall(6,"delete",{id:c.id});
 assert.equal((await wall(7,"read",{id})).items.length,1);
 assert.equal((await wall(8,"vote",{id:child.id,value:1})).error,"unavailable");
 await db.exec("begin");
 try{
  await db.query("update after_hours_private.wall_items set removed=true where id=$1",[id]);
  assert.equal((await wall(6,"read",{id})).error,"unavailable");
 }finally{await db.exec("rollback")}
 await wall(7,"block",{id});
 assert.equal((await wall(7,"image",{id,kind:"image"})).error,"unavailable");
 assert.equal((await wall(7,"read",{id})).error,"unavailable");
 assert.equal((await wall(7,"vote",{id,value:1})).error,"unavailable");
 const reverse=await wall(7,"post",create("Other direction"));
 assert.equal((await wall(6,"read",reverse)).error,"unavailable");
 await db.exec("begin");
 try{
  await db.exec("update after_hours_private.pilot set expires_at=now() where email='case6@nsut.ac.in'");
  assert.equal((await wall(6)).error,"denied");assert.equal((await wall(8,"read",{id})).error,"unavailable");
 }finally{await db.exec("rollback")}
});

const activity=async(n,op="read",payload={})=>(await db.query("select public.ah_activity($1,$2,$3::jsonb) as data",[uid(n),op,JSON.stringify(payload)])).rows[0].data;
test("M9 isolates notification ownership, limits direct access and checks eligibility again",async()=>{
 const file=(await readdir(new URL("../supabase/migrations/",import.meta.url))).find(x=>/^\d+_activity\.sql$/.test(x));
 await migration(file.slice(0,-4));
 for(const role of ["anon","authenticated"]){
  await db.exec("set role "+role);
  try{
   await assert.rejects(activity(1,"queue"),{code:"42501"});
   await assert.rejects(db.query("select * from after_hours_private.cases"),{code:"42501"});
  }finally{await db.exec("reset role")}
 }
 assert.equal((await activity(99)).error,"denied");
 assert.equal((await activity(1,"queue")).error,"denied");
 const {id}=await wall(1,"post",create("Test notice"));
 const comment=await wall(3,"reply",create("Reply",{id}));
 assert.ok(comment.id);
 const notice=(await activity(1)).items.find(x=>x.link==="/wall?post="+id);
 assert.ok(notice&&!notice.seen);assert.equal((await activity(2)).items.length,0);
 await activity(3,"seen",{id:notice.id});assert.equal((await activity(1,"count")).unread,1);
 await activity(1,"seenAll");assert.equal((await activity(1,"count")).unread,0);
 await wall(3,"delete",comment);assert.equal((await activity(1)).items.length,0);
});
test("M9 respects event withdrawals, edits, moderation assignments and appeals",async()=>{
 const {id}=await act(1,"create",plan());
 const args={id,revision:(await at(3,id)).revision};
 await act(3,"respond",{...args,choice:"yes"});
 assert.equal((await activity(1)).items[0].link,"/events?event="+id);
 await act(1,"edit",{...args,...plan({title:"Evening game"})});
 assert.equal((await activity(3)).items[0].detail,"Evening game");
 await act(3,"respond",{id,revision:(await at(3,id)).revision,choice:"withdraw"});
 assert.equal((await activity(1)).items.length,0);assert.equal((await activity(3)).items.length,0);
 await db.exec(`insert into after_hours_private.moderators values('${uid(5)}',now()+interval '1 hour'),('${uid(6)}',now()+interval '1 hour')`);
 const post=await wall(3,"post",create("Moderation test"));
 await wall(1,"report",{id:post.id,kind:"content",reason:"Spam or scam"});
 const row=(await activity(5,"queue")).cases.find(c=>c.reason==="content · Spam or scam");
 assert.ok(row);const arg={id:row.id};
 assert.equal((await activity(5,"evidence",arg)).error,"denied");
 assert.ok((await activity(5,"claim",arg)).ok);assert.equal((await activity(6,"claim",arg)).error,"taken");
 assert.equal((await activity(6,"evidence",arg)).error,"denied");
 assert.equal((await activity(5,"evidence",arg)).detail,"Moderation test");
 assert.ok((await activity(5,"resolve",{...arg,choice:"remove",text:"Spam policy"})).ok);
 assert.equal((await activity(5,"resolve",{...arg,choice:"ban",text:"Spam policy"})).error,"unavailable");
 assert.equal((await wall(1,"read",post)).error,"unavailable");
 assert.equal((await activity(3)).items[0].category,"Safety");
 const second=await wall(3,"post",create("Another test"));
 await wall(1,"report",{id:second.id,kind:"account",reason:"Repeated abuse"});
 const selected=(await activity(5,"queue")).cases.find(c=>c.reason==="account · Repeated abuse");
 await activity(5,"claim",selected);
 assert.equal((await activity(5,"resolve",{id:selected.id,choice:"ban",text:"Repeated abuse"})).error,"denied");
 await activity(5,"evidence",selected);
 assert.ok((await activity(5,"resolve",{id:selected.id,choice:"suspend",text:"Repeated abuse"})).ok);
 assert.equal((await wall(3)).error,"denied");assert.equal((await act(3,"read")).error,"denied");
 assert.ok((await activity(3,"appeal",{text:"Review request"})).ok);
 const appeal=(await activity(6,"queue")).cases.find(c=>c.category==="Appeal");
 await activity(6,"claim",appeal);await activity(6,"evidence",appeal);assert.ok((await activity(6,"resolve",{id:appeal.id,choice:"restore",text:"Appeal granted"})).ok);
 assert.ok((await wall(3)).items);
 await db.exec(`update after_hours_private.moderators set expires=now() where uid='${uid(6)}'`);
 assert.equal((await activity(6,"queue")).error,"denied");
});
test("M9 blocks across sections and limits evidence to a single reported message",async()=>{
 const tid=(await db.query("select id from after_hours_private.rv_threads limit 1")).rows[0].id;
 const rpc=async(n,op="inbox")=>(await db.query("select public.ah_rendezvous($1,$2,$3) result",[uid(n),op,{thread:tid}])).rows[0].result;
 assert.ok((await rpc(1,"chat")).unavailable);
 await db.exec(`delete from after_hours_private.scene_blocks where actor='${uid(2)}' and target='${uid(1)}';
 update after_hours_private.rv_profiles set approved=true,active=true where uid in ('${uid(1)}','${uid(2)}')`);
 const m=(await rpc(1,"chat")).messages.find(m=>!m.mine);
 const data={id:tid,seq:m.seq,text:"Unwanted message"};
 assert.equal((await activity(3,"message",data)).error,"denied");
 assert.ok((await activity(1,"message",data)).ok);
 const queue=await activity(5,"queue"),row=queue.cases.find(c=>c.category==="Message");
 assert.ok(row);assert.ok(!JSON.stringify(queue).includes(m.text));
 await activity(5,"claim",row);assert.equal((await activity(5,"evidence",row)).detail,m.text);
 const post=await wall(1,"post",create("Across sections"));
 await wall(2,"block",post);
 assert.ok((await rpc(1,"chat")).unavailable);
 assert.equal(await at(2,(await act(1,"create",plan())).id),undefined);
});

test("operator snapshot withholds counts until five distinct people contribute",async()=>{
  const query=await readFile(new URL("../docs/M10-METRICS.sql",import.meta.url),"utf8");
  async function posts(){
    const {rows}=await db.query(query);
    assert.equal(rows.length,14);
    return rows.find(x=>x.metric==="Wall posts (7 days)").total;
  }
  await db.exec("begin");
  try {
    await db.exec("update after_hours_private.wall_items set removed=true");
    for(const n of [1,1,2,3,4,5]){
      await db.query("insert into after_hours_private.wall_items(author,token,body) values($1,gen_random_uuid(),'Fixture')",[uid(n)]);
      if(n===4)assert.equal(await posts(),null);
    }
    assert.equal(Number(await posts()),6);
  } finally {await db.exec("rollback")}
});

const staff=async(n,op="overview",payload={})=>(await db.query(
 "select public.ah_admin($1,$2,$3::jsonb) as data",[uid(n),op,JSON.stringify(payload)])).rows[0].data;
test("Admin requires two current grants, a complete eligible account and a server connection",async()=>{
 const file=(await readdir(new URL("../supabase/migrations/",import.meta.url))).find(x=>/^\d+_admin_dashboard\.sql$/.test(x));
 await migration(file.slice(0,-4));
 assert.equal((await staff(5)).error,"denied");
 for(const role of ["anon","authenticated","service_role"]){
  await db.exec("set role "+role);
  try{
   await assert.rejects(db.query("select * from ah_staff.administrators"),{code:"42501"});
   if(role==="service_role")assert.equal((await staff(1)).error,"denied");
   else await assert.rejects(staff(5),{code:"42501"});
  }finally{await db.exec("reset role")}
 }
 await db.exec(`update after_hours_private.moderators set expires=now()+interval '1 hour' where uid in ('${uid(6)}','${uid(5)}');
 insert into ah_staff.administrators select uid,now()+interval '30 minutes' from after_hours_private.moderators where uid in ('${uid(5)}','${uid(6)}')`);
 await db.exec("set role service_role");
 try{assert.ok((await staff(5)).stats.verified>0)}finally{await db.exec("reset role")}
});
test("Independent dating review is exclusive, expires on pause, requires all files and rejects stale decisions",async()=>{
 await db.exec("begin");
 try{
 const paths=[1,2,3].map(n=>uid(1)+"/"+n+".webp");
 const init=(await db.query("update after_hours_private.rv_profiles set photos=$1,approved=false,active=true where uid=$2 returning revision",[paths,uid(1)])).rows[0];
 const id=init.revision;
 await db.query("insert into storage.objects(bucket_id,name) select 'ah-rendezvous',unnest($1::text[])",[paths]);
 const {review}=await staff(5,"open",{id});
 assert.ok(review.ticket);assert.equal(review.prompts.length,2);
 for(const x of [uid(1),"email","seeking","gender","webp","bio"])assert.ok(!JSON.stringify(review).includes(x));
 assert.equal((await staff(6,"open",{id})).error,"busy");
 const args={id,ticket:review.ticket,confirmed:true};
 assert.equal((await staff(5,"approve",args)).error,"incomplete");
 assert.equal((await staff(6,"photo",{...args,slot:1})).error,"stale");
 await db.query("update after_hours_private.rv_profiles set active=false where uid=$1",[uid(1)]);
 await db.query("update after_hours_private.rv_profiles set active=true where uid=$1",[uid(1)]);
 assert.equal((await staff(5,"photo",{...args,slot:1})).error,"stale");
 args.ticket=(await staff(5,"open",{id})).review.ticket;
 for(const slot of [1,2,3]){
  const {path}=await staff(5,"photo",{...args,slot});
  assert.equal(path,paths[slot-1]);
  assert.ok((await staff(5,"received",{...args,slot,path})).ok);
 }
 assert.equal((await staff(5,"approve",{...args,confirmed:false})).error,"incomplete");
 await db.query("delete from storage.objects where name=$1",[paths[1]]);
 assert.equal((await staff(5,"approve",args)).error,"incomplete");
 await db.query("insert into storage.objects values('ah-rendezvous',$1)",[paths[1]]);
 assert.ok((await staff(5,"approve",args)).ok);
 assert.equal((await staff(5,"approve",args)).error,"stale");
 await db.query("update after_hours_private.rv_profiles set approved=false where uid=$1",[uid(1)]);
 args.ticket=(await staff(5,"open",{id})).review.ticket;
 assert.ok((await staff(5,"return",{...args,note:"Please replace the first photo."})).ok);
 assert.equal((await db.query("select active from after_hours_private.rv_profiles where uid=$1",[uid(1)])).rows[0].active,false);
 assert.ok((await activity(1)).items.some(x=>x.label.includes("Please replace")));
 }finally{await db.exec("rollback")}
});
test("Admin search has limited fields. Restrictions and society permissions change actual membership",async()=>{
 await db.exec("begin");
 try{
 await db.query("update public.ah_profiles set display_name='Test Pilot' where user_id=$1",[uid(4)]);
 const list=await staff(5,"lookup",{query:"Test Pilot"});
 const person=list.people[0].id;
 assert.ok(person);for(const x of [uid(4),"@","dating","bio","seeking"])assert.ok(!JSON.stringify(list).includes(x));
 const reason={person,note:"Test protection"};
 assert.ok((await staff(5,"suspend",reason)).ok);
 assert.ok((await staff(5,"lookup",{query:"Test Pilot"})).people[0].restriction==="Suspended");
 assert.equal((await staff(5,"ban",reason)).error,"stale");
 assert.ok((await staff(5,"restore",{...reason,restriction:"Suspended"})).ok);
 assert.ok((await staff(5,"create",{query:"TT Club"})).ok);
 assert.equal((await staff(5,"create",{query:"tt club"})).error,"duplicate");
 const group=async()=>(await staff(5,"groups")).groups.find(g=>g.name==="TT Club");
 const {id,verified}=await group();assert.equal(verified,false);
 assert.equal((await staff(5,"assign",{person,id})).error,"invalid");
 assert.ok((await staff(5,"assign",{person,id,confirmed:true})).ok);
 assert.equal((await group()).members[0].id,person);
 assert.ok((await staff(5,"enable",{id,confirmed:true})).ok);
 assert.equal((await group()).verified,true);
 assert.ok((await staff(5,"pause",{id})).ok);
 assert.ok((await staff(5,"revoke",{person,id})).ok);
 assert.deepEqual((await group()).members,[]);
 assert.ok((await staff(5,"history")).history.some(x=>x.action==="revoke"));
 await db.query("update ah_staff.administrators set expires=now() where uid=$1",[uid(5)]);
 assert.equal((await staff(5,"groups")).error,"denied");
 }finally{await db.exec("rollback")}
});

test("Only one verified owner. Both roles required for every review path", async()=>{
 // Remove earlier multi-reviewer fixtures only in this disposable database.
 await db.exec("delete from after_hours_private.moderators");
 const file=(await readdir(new URL("../supabase/migrations/",import.meta.url))).find(x=>/^\d+_sole_owner\.sql$/.test(x));
 await migration(file.slice(0,-4));
 const check=async n=>(await staff(n,"check")).ok===true;
 const denied=async n=>{
  assert.equal(await check(n),false);
  assert.equal((await activity(n)).moderator,false);
  for(const op of ["queue","claim","release","evidence","media","resolve"])assert.equal((await activity(n,op)).error,"denied");
 };
 await denied(5);
 await db.query("insert into ah_staff.owner(uid) values($1)",[uid(5)]);
 await assert.rejects(db.query("insert into ah_staff.owner(uid) values($1)",[uid(6)]),{code:"23505"});
 await assert.rejects(db.query("insert into ah_staff.owner values(false,$1)",[uid(6)]),{code:"23514"});
 const mod=n=>db.query("insert into after_hours_private.moderators values($1,now()+interval '1 hour')",[uid(n)]);
 await assert.rejects(mod(6),{code:"23503"});
 await mod(5);await denied(5);
 await db.query("insert into ah_staff.administrators values($1,now()+interval '1 hour')",[uid(5)]);
 for(const role of ["anon","authenticated","service_role"]){
  await db.exec("set role "+role);
  try{
   await assert.rejects(db.query("select * from ah_staff.owner"),{code:"42501"});
   await assert.rejects(db.query("delete from ah_staff.owner"),{code:"42501"});
   await assert.rejects(db.query("select ah_staff.ah_activity($1,'queue','{}')",[uid(5)]),{code:"42501"});
   if(role==="service_role"){
    assert.equal(await check(5),true);
    assert.equal((await activity(5)).moderator,true);
    assert.equal((await activity(5,"queue")).error,undefined);
    await denied(6);
   }else{
    await assert.rejects(activity(5),{code:"42501"});
    await assert.rejects(check(5),{code:"42501"});
   }
  }finally{await db.exec("reset role")}
 }
 for(const table of ["ah_staff.administrators","after_hours_private.moderators"]){
  await db.exec("begin");
  try{await db.exec("update "+table+" set expires=now()");await denied(5)}finally{await db.exec("rollback")}
 }
 await db.exec("delete from ah_staff.owner");
 await denied(5);
 assert.equal((await db.query("select * from ah_staff.administrators")).rows.length,0);
 assert.equal((await db.query("select * from after_hours_private.moderators")).rows.length,0);
});
