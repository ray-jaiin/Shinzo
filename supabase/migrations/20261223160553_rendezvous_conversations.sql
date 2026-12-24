-- Upgrade M5 in place. Keep both existing photo paths and the original prompt.
alter table after_hours_private.rv_profiles drop constraint rv_profiles_check,
 alter photos set default array[null,null,null]::text[],
 add column revision uuid not null default gen_random_uuid(),
 add column digests text[] not null default array[null,null,null]::text[];
update after_hours_private.rv_profiles set photos[3]=null,active=false,approved=false;
alter table after_hours_private.rv_profiles add constraint rv_complete check(
 cardinality(photos)=3 and (not active or (
 array_position(photos,null) is null and photos[1]<>photos[2] and photos[1]<>photos[3] and photos[2]<>photos[3]
 and coalesce(length(btrim(details->>'prompt')),0)>0 and coalesce(length(btrim(details->>'prompt2')),0)>0
 and details->>'prompt'<>details->>'prompt2'
 and coalesce(length(btrim(details->>'answer')),0) between 1 and 150
 and coalesce(length(btrim(details->>'answer2')),0) between 1 and 150)));
alter table after_hours_private.rv_actions add column subject text,
 add column note text, add column target_revision uuid,
 add constraint rv_intro check((note is null and subject is null) or
   (kind='like' and note is not null and subject is not null and target_revision is not null
    and length(btrim(note)) between 1 and 240 and subject in ('photo1','photo2','photo3','prompt1','prompt2')));

create table after_hours_private.rv_threads (
 id uuid primary key default gen_random_uuid(),
 lo uuid not null references after_hours_private.rv_profiles on delete cascade,
 hi uuid not null references after_hours_private.rv_profiles on delete cascade,
 created_at timestamptz not null default clock_timestamp(), ended boolean not null default false,
 unique(lo,hi), check(lo<hi)
);
create index rv_hi on after_hours_private.rv_threads(hi);
create table after_hours_private.rv_inbox (
 thread uuid references after_hours_private.rv_threads on delete cascade,
 owner_id uuid references after_hours_private.rv_profiles on delete cascade,
 seen bigint, cleared bigint not null default 0, primary key(owner_id,thread)
);
create index rv_inbox_thread on after_hours_private.rv_inbox(thread);
create table after_hours_private.rv_messages (
 seq bigint generated always as identity primary key,
 thread uuid not null references after_hours_private.rv_threads on delete cascade,
 author uuid not null references after_hours_private.rv_profiles on delete cascade,
 token uuid not null default gen_random_uuid(), body text not null check(length(btrim(body)) between 1 and 1000),
 subject text, target_revision uuid, sent timestamptz not null default clock_timestamp(),
 unique(thread,author,token)
);
create index rv_history on after_hours_private.rv_messages(thread,seq desc);
create index rv_author on after_hours_private.rv_messages(author);
alter table after_hours_private.rv_threads enable row level security;
alter table after_hours_private.rv_inbox enable row level security;
alter table after_hours_private.rv_messages enable row level security;

create view after_hours_private.rv_live with (security_invoker=true) as
 select d.*,p.programme,p.graduation_year from after_hours_private.rv_profiles d
 join public.ah_profiles p on p.user_id=d.uid join auth.users u on u.id=d.uid
 where d.active and d.approved and p.complete and u.email_confirmed_at is not null
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
 and after_hours_private.approved(u.email);
create view after_hours_private.rv_open with (security_invoker=true) as
 select i.owner_id,i.thread,i.seen,i.cleared,t.created_at,d.uid as peer,d.details,d.photos,d.revision,
 d.programme,d.graduation_year
 from after_hours_private.rv_inbox i join after_hours_private.rv_threads t on t.id=i.thread
 join after_hours_private.rv_live self on self.uid=i.owner_id
 join after_hours_private.rv_live d on d.uid=case when t.lo=i.owner_id then t.hi else t.lo end
 where not t.ended and i.owner_id in(t.lo,t.hi)
 and not exists(select from after_hours_private.rv_actions a where a.kind in ('block','report')
 and ((a.actor=t.lo and a.target=t.hi) or (a.actor=t.hi and a.target=t.lo)));
revoke all on after_hours_private.rv_threads,after_hours_private.rv_inbox,after_hours_private.rv_messages,
 after_hours_private.rv_live,after_hours_private.rv_open from public,anon,authenticated,service_role;

-- Keep the existing service-only boundary. All actors come from verified server sessions.
create or replace function public.ah_rendezvous(who uuid, op text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me after_hours_private.rv_profiles%rowtype;
 own public.ah_profiles%rowtype;
 candidate after_hours_private.rv_live%rowtype;
 room after_hours_private.rv_open%rowtype;
 today date; used int; old_file text; slot int; peer_id uuid;
 tid uuid := (payload->>'thread')::uuid;
 card jsonb; items jsonb; summary jsonb; last_seq bigint;
begin
 if not exists(select 1 from auth.users u where id=who and email_confirmed_at is not null
   and deleted_at is null and (banned_until is null or banned_until<=now())
   and after_hours_private.approved(u.email)) then raise exception 'Not eligible'; end if;
 if tid is not null then
   select case when lo=who then hi else lo end into peer_id from after_hours_private.rv_threads
    where id=tid and who in(lo,hi);
   if not found then return '{"unavailable":true}'; end if;
 else
   select uid into peer_id from after_hours_private.rv_profiles where ref=(payload->>'ref')::uuid;
 end if;
 -- Same order for both participants, including simultaneous reciprocal likes and unmatch/send.
 perform 1 from public.ah_profiles where user_id in(who,peer_id) order by user_id for update;
 select * into own from public.ah_profiles where user_id=who and complete;
 if not found then raise exception 'Finish account setup'; end if;
 today:=(clock_timestamp() at time zone 'Asia/Kolkata')::date;
 if op='save' then
   -- An obsolete M5 client must never overwrite a profile upgraded with two prompts.
   if not (payload ? 'prompt2') and exists(select from after_hours_private.rv_profiles
      where uid=who and details ? 'prompt2') then raise exception 'Update the app'; end if;
   insert into after_hours_private.rv_profiles as d(uid,details) values(who,payload)
   on conflict(uid) do update set details=excluded.details,revision=gen_random_uuid(),active=false,approved=false
   where d.details is distinct from excluded.details;
 end if;
 select * into me from after_hours_private.rv_profiles where uid=who;
 if op='photo' then
   slot:=(payload->>'slot')::int;
   if me.uid is null or slot not in (1,2,3) then raise exception 'Save details first'; end if;
   if exists(select from generate_series(1,3) n where n<>slot and me.digests[n]=payload->>'digest') then
     return '{"duplicate":true}';
   end if;
   old_file:=me.photos[slot];
   update after_hours_private.rv_profiles set photos[slot]=payload->>'file',digests[slot]=payload->>'digest',
    approved=false,active=false,revision=gen_random_uuid() where uid=who;
   return jsonb_build_object('old',old_file);
 elsif op='own' then
   if payload->>'revision' is not null and payload->>'revision' is distinct from me.revision::text then
     return '{"unavailable":true}';
   end if;
   return jsonb_build_object('path',me.photos[(payload->>'slot')::int]);
 elsif op in ('activate','pause') then
   if me.uid is null or (op='activate' and ((payload->>'revision')::uuid is distinct from me.revision
     or payload->'consent' is distinct from 'true'::jsonb or array_position(me.photos,null) is not null
     or coalesce(me.details->>'answer2','')='')) then return '{"unavailable":true}'; end if;
   update after_hours_private.rv_profiles set active=(op='activate') where uid=who;
   return '{"ok":true}';
 elsif op='save' then return '{"ok":true}';
 end if;

 if tid is not null then
   select * into room from after_hours_private.rv_open where owner_id=who and thread=tid;
   if not found then return '{"unavailable":true}'; end if;
   if op='portrait' then
     if payload->>'revision' is distinct from room.revision::text then return '{"unavailable":true}'; end if;
     return jsonb_build_object('path',room.photos[(payload->>'slot')::int]);
   elsif op in ('unmatch','block','report') then
     if op<>'unmatch' then
       insert into after_hours_private.rv_actions(actor,target,kind,day_ist,reason)
       values(who,room.peer,op,today,payload->>'reason') on conflict do nothing;
     end if;
     update after_hours_private.rv_threads set ended=true where id=tid;
     return '{"ok":true}';
   elsif op='send' then
     insert into after_hours_private.rv_messages(thread,author,token,body)
       values(tid,who,(payload->>'token')::uuid,payload->>'text')
       on conflict(thread,author,token) do nothing;
     return '{"ok":true}';
   elsif op in ('chat','clear','seen') then
     select coalesce(max(seq),0) into last_seq from after_hours_private.rv_messages where thread=tid;
     if op='clear' then
       update after_hours_private.rv_inbox set cleared=last_seq,seen=last_seq where thread=tid and owner_id=who;
       return '{"ok":true}';
     elsif op='seen' then
       update after_hours_private.rv_inbox set seen=greatest(seen,least(last_seq,(payload->>'seq')::bigint))
        where thread=tid and owner_id=who;
       return '{"ok":true}';
     end if;
     select coalesce(jsonb_agg(jsonb_build_object('seq',seq,'mine',author=who,'text',body,'at',sent,
       'subject',case when target_revision=(case when author=who then room.revision else me.revision end)
        then subject when subject is not null then 'changed' end) order by seq),'[]'::jsonb) into items
     from (select * from after_hours_private.rv_messages where thread=tid and seq>room.cleared
       and (payload->>'before' is null or seq<(payload->>'before')::bigint) order by seq desc limit 50) page;
     return jsonb_build_object('messages',items,'profile',jsonb_build_object('name',room.details->'name',
       'age',room.details->'age','bio',room.details->'bio','songs',room.details->'songs',
       'intent',room.details->'intent','interests',room.details->'interests','prompt',room.details->'prompt',
       'answer',room.details->'answer','prompt2',room.details->'prompt2','answer2',room.details->'answer2',
       'programme',room.programme,'year',room.graduation_year,'revision',room.revision),
       'ownRevision',me.revision,'ownPrompts',jsonb_build_array(me.details->'answer',me.details->'answer2'));
   end if;
   return '{"unavailable":true}';
 end if;

 if op='inbox' then
   if not coalesce(me.active and me.approved,false) then return '{"matches":[],"paused":true}'; end if;
   select coalesce(jsonb_agg(jsonb_build_object('thread',r.thread,'name',r.details->'name',
     'revision',r.revision,'matched',r.created_at,'fresh',r.seen is null,
     'last',m.body,'at',m.sent,'unread',coalesce(m.author<>who and m.seq>coalesce(r.seen,0),false))
     order by r.created_at desc),'[]'::jsonb) into summary
    from after_hours_private.rv_open r left join lateral
      (select * from after_hours_private.rv_messages where thread=r.thread and seq>r.cleared order by seq desc limit 1) m on true
    where r.owner_id=who;
   return jsonb_build_object('matches',summary);
 end if;

 select count(*) into used from after_hours_private.rv_actions where actor=who and kind='like' and day_ist=today;
 if me.active and me.approved then
   select d.* into candidate from after_hours_private.rv_live d where d.uid<>who
    and after_hours_private.rv_accepts(me.details,d.details,d.programme,d.graduation_year)
    and after_hours_private.rv_accepts(d.details,me.details,own.programme,own.graduation_year)
    and not exists(select from after_hours_private.rv_actions a where
      (a.actor=who and a.target=d.uid and (a.kind<>'pass' or a.day_ist=today))
      or (a.target=who and a.actor=d.uid and a.kind in ('block','report')))
   order by d.ref limit 1;
   if found then
     if op='read' then
       card:=jsonb_build_object('ref',candidate.ref,'revision',candidate.revision,'programme',candidate.programme,
        'year',candidate.graduation_year,'prompt',candidate.details->'prompt','answer',candidate.details->'answer',
        'prompt2',candidate.details->'prompt2','answer2',candidate.details->'answer2');
       if candidate.details->'shareIntro'='true'::jsonb then
         card:=card||jsonb_build_object('first',split_part(btrim(candidate.details->>'name'),' ',1),
          'age',candidate.details->'age','interests',candidate.details->'interests');
       end if;
     elsif candidate.uid=peer_id and candidate.revision::text=payload->>'revision' then
       if op='view' then return jsonb_build_object('path',candidate.photos[(payload->>'slot')::int]); end if;
       if op='like' and used>=10 then return '{"limit":true}'; end if;
       if op in ('like','pass','block','report') then
         insert into after_hours_private.rv_actions(actor,target,kind,day_ist,reason,subject,note,target_revision)
          values(who,candidate.uid,op,today,payload->>'reason',payload->>'subject',payload->>'note',candidate.revision)
          on conflict(actor,target,kind) do update set day_ist=today,created_at=now() where excluded.kind='pass';
         if op='like' and exists(select from after_hours_private.rv_actions where actor=candidate.uid and target=who and kind='like') then
           insert into after_hours_private.rv_threads(lo,hi) values(least(who,peer_id),greatest(who,peer_id))
             on conflict do nothing returning id into tid;
           if tid is not null then
             insert into after_hours_private.rv_inbox(thread,owner_id) values(tid,who),(tid,peer_id);
             insert into after_hours_private.rv_messages(thread,author,body,subject,target_revision)
               select tid,actor,note,subject,target_revision from after_hours_private.rv_actions
               where kind='like' and note is not null and ((actor=who and target=peer_id) or (actor=peer_id and target=who))
               order by created_at,actor;
           end if;
         end if;
         return jsonb_build_object('ok',true,'thread',tid);
       end if;
     end if;
   end if;
 end if;
 if op<>'read' then return '{"unavailable":true}'; end if;
 return jsonb_build_object('details',me.details,'revision',me.revision,'active',me.active,'approved',me.approved,
   'remaining',10-used,'card',card,'photos',array[me.photos[1] is not null,me.photos[2] is not null,me.photos[3] is not null]);
end $$;
revoke all on function public.ah_rendezvous(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ah_rendezvous(uuid,text,jsonb) to service_role;
