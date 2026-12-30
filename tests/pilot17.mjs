import {readFile,readdir} from 'node:fs/promises'
import {PGlite} from '@electric-sql/pglite'
export const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
export async function campus(options={}){
 const db=new PGlite()
 await db.exec(`create role anon;create role authenticated;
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
 `)
 const root=new URL('../supabase/migrations/',import.meta.url)
 for (const f of (await readdir(root)).sort()){
  if(!f.endsWith('.sql')||options.legacy&&(f.endsWith('_afterhours_v3.sql')||f.includes('_shinzo')))continue
  const sql=await readFile(new URL(f,root),'utf8')
  try {await db.exec(sql)}catch(e){throw Error(f+': '+e.message+' '+e.where+' '+sql.slice(+e.position-100,+e.position+50))}
 }
 for(let n=1;n<=16;n++){
  await db.exec(`insert into after_hours_private.pilot(email,adult_checked,student_checked,expires_at)
   values('case${n}@nsut.ac.in',true,true,now()+interval '1 day');
   insert into auth.users(id,email,email_confirmed_at) values('${uid(n)}','case${n}@nsut.ac.in',now());
   insert into auth.sessions values('${uid(n)}','${uid(n)}',null);
   insert into public.ah_profiles(user_id,display_name,complete,programme,graduation_year)
    values('${uid(n)}','Student${n} Test',true,'Biotechnology',2027);`)
 }
 return db
}
export const rpc=db=>async(n,op,data={},area='market')=>{
 const result=await db.query('select public.ah_v3($1,$2,$3,$4::jsonb) as v',[uid(n),area,op,JSON.stringify({token:crypto.randomUUID(),...data})])
 return result.rows[0].v
}
