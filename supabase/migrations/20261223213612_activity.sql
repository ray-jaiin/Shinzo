-- M9. No role provisioning, Auth changes, student fixtures or public grants.
create table after_hours_private.moderators(
 uid uuid primary key references public.ah_profiles on delete cascade,
 expires timestamptz not null
);
create table after_hours_private.restrictions(
 uid uuid primary key references public.ah_profiles on delete cascade,
 until_at timestamptz not null, explanation text not null
);
create table after_hours_private.alerts(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.ah_profiles on delete cascade,
 actor uuid references public.ah_profiles on delete cascade, category text not null, subject uuid,
 label text not null, created timestamptz not null default clock_timestamp(), seen boolean not null default false
);
create index alerts_owner on after_hours_private.alerts(owner_id,created desc);
create index alerts_actor on after_hours_private.alerts(actor);
create table after_hours_private.cases(
 id uuid primary key default gen_random_uuid(), reporter uuid references public.ah_profiles on delete cascade,
 target uuid references public.ah_profiles on delete cascade, category text not null, subject uuid,
 message_seq bigint, reason text not null, created timestamptz not null default clock_timestamp(),
 assigned uuid references public.ah_profiles on delete set null,
 outcome text, decision text, resolved timestamptz, unique(reporter,message_seq)
);
create index cases_reporter on after_hours_private.cases(reporter);
create index cases_target on after_hours_private.cases(target);
create index cases_assigned on after_hours_private.cases(assigned);
create index cases_queue on after_hours_private.cases(resolved,created);
create table after_hours_private.actions_log(
 id bigint generated always as identity primary key, operator_id uuid not null, subject uuid,
 action text not null, note text, created timestamptz not null default clock_timestamp()
);
create index actions_by_case on after_hours_private.actions_log(subject,operator_id,action);
do $$
declare t text;
begin
 foreach t in array array['moderators','restrictions','alerts','cases','actions_log'] loop
  execute format('alter table after_hours_private.%I enable row level security',t);
  execute format('revoke all on after_hours_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

-- Keep OTP, pilot approval and personal account access separate from social restrictions.
create function after_hours_private.pilot_member(u uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.ah_profiles p join auth.users a on a.id=p.user_id
  where p.user_id=u and p.complete and a.email_confirmed_at is not null and a.deleted_at is null
  and (a.banned_until is null or a.banned_until<=now()) and after_hours_private.approved(a.email))
$$;
revoke all on function after_hours_private.pilot_member(uuid) from public,anon,authenticated,service_role;
create or replace function after_hours_private.scene_member(u uuid) returns boolean language sql stable set search_path='' as $$
 select after_hours_private.pilot_member(u) and not exists(
  select from after_hours_private.restrictions where uid=u and until_at>now())
$$;
create or replace function after_hours_private.scene_blocked(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from after_hours_private.scene_blocks where (actor=a and target=b) or (actor=b and target=a))
 or exists(select from after_hours_private.wall_blocks where (actor=a and target=b) or (actor=b and target=a))
 or exists(select from after_hours_private.rv_actions where kind in ('block','report') and
 ((actor=a and target=b) or (actor=b and target=a)))
$$;
create or replace view after_hours_private.rv_live with (security_invoker=true) as
 select d.*,p.programme,p.graduation_year from after_hours_private.rv_profiles d
 join public.ah_profiles p on p.user_id=d.uid where d.active and d.approved and after_hours_private.scene_member(d.uid);
create or replace view after_hours_private.rv_open with (security_invoker=true) as
 select i.owner_id,i.thread,i.seen,i.cleared,t.created_at,d.uid as peer,d.details,d.photos,d.revision,
 d.programme,d.graduation_year
 from after_hours_private.rv_inbox i join after_hours_private.rv_threads t on t.id=i.thread
 join after_hours_private.rv_live self on self.uid=i.owner_id
 join after_hours_private.rv_live d on d.uid=case when t.lo=i.owner_id then t.hi else t.lo end
 where not t.ended and i.owner_id in(t.lo,t.hi) and not after_hours_private.scene_blocked(t.lo,t.hi);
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
 if not after_hours_private.scene_member(who) then return '{"unavailable":true,"restricted":true}'; end if;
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
   if not (payload ? 'visibility') and exists(select from after_hours_private.rv_profiles
      where uid=who and details ? 'visibility') then raise exception 'Update the app'; end if;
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
       'bio',room.details->'bio','songs',room.details->'songs',
       'intent',room.details->'intent','interests',room.details->'interests','prompt',room.details->'prompt',
       'answer',room.details->'answer','prompt2',room.details->'prompt2','answer2',room.details->'answer2',
       'revision',room.revision) || after_hours_private.rv_visible_info(room.details,room.programme),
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
   select d.* into candidate from after_hours_private.rv_live d where d.uid<>who and not after_hours_private.scene_blocked(who,d.uid)
    and after_hours_private.rv_accepts(me.details,d.details,d.programme,d.graduation_year)
    and after_hours_private.rv_accepts(d.details,me.details,own.programme,own.graduation_year)
    and not exists(select from after_hours_private.rv_actions a where
      (a.actor=who and a.target=d.uid and (a.kind<>'pass' or a.day_ist=today))
      or (a.target=who and a.actor=d.uid and a.kind in ('block','report')))
   order by d.ref limit 1;
   if found then
     if op='read' then
       card:=jsonb_build_object('ref',candidate.ref,'revision',candidate.revision,
        'prompt',candidate.details->'prompt','answer',candidate.details->'answer',
        'prompt2',candidate.details->'prompt2','answer2',candidate.details->'answer2')
        || after_hours_private.rv_visible_info(candidate.details,candidate.programme);
       if candidate.details->'shareIntro'='true'::jsonb then
         card:=card||jsonb_build_object('first',split_part(btrim(candidate.details->>'name'),' ',1),
          'interests',candidate.details->'interests');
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

-- Alerts store references. Visibility and current response state are checked again on every read.
create function after_hours_private.capture_activity() returns trigger language plpgsql set search_path='' as $$
declare host_id uuid; author_id uuid;
begin
 if tg_table_name='wall_items' then
  if new.root is null then return new; end if;
  select author into author_id from after_hours_private.wall_items where id=coalesce(new.parent,new.root);
  if author_id<>new.author then
   insert into after_hours_private.alerts(owner_id,actor,category,subject,label)
   values(author_id,new.author,'Wall',new.id,case when new.parent is null then 'replied to your post' else 'replied to your comment' end);
  end if;
 elsif tg_table_name='scene_responses' then
  select host into host_id from after_hours_private.scene_events where id=new.event;
  delete from after_hours_private.alerts where subject=new.event and category='Scene'
   and ((actor=new.uid and owner_id=host_id) or (actor=host_id and owner_id=new.uid and label in ('approved your request','declined your request')));
  if new.answer='yes' and new.uid<>host_id then
   if new.state in ('pending','approved') then
    insert into after_hours_private.alerts(owner_id,actor,category,subject,label)
     values(host_id,new.uid,'Scene',new.event,case when new.state='pending' then 'requested to join' else 'joined' end);
   end if;
   if tg_op='UPDATE' and old.state<>new.state and new.state in ('approved','declined') then
    insert into after_hours_private.alerts(owner_id,actor,category,subject,label)
     values(new.uid,host_id,'Scene',new.event,case when new.state='approved' then 'approved your request' else 'declined your request' end);
   end if;
  end if;
 elsif tg_table_name='scene_events' then
  if new.revision is distinct from old.revision then
   insert into after_hours_private.alerts(owner_id,actor,category,subject,label)
    select uid,new.host,'Scene',new.id,case when new.cancelled then 'cancelled' else 'updated' end
    from after_hours_private.scene_responses where event=new.id and state in ('approved','pending') and uid<>new.host;
  end if;
 elsif tg_table_name='scene_invites' then
  insert into after_hours_private.alerts(owner_id,actor,category,subject,label)
    select new.uid,host,'Scene',new.event,'invited you to' from after_hours_private.scene_events where id=new.event;
 end if;
 return new;
end $$;
revoke all on function after_hours_private.capture_activity() from public,anon,authenticated,service_role;
create trigger wall_reply_activity after insert on after_hours_private.wall_items for each row execute function after_hours_private.capture_activity();
create trigger response_activity after insert or update on after_hours_private.scene_responses for each row execute function after_hours_private.capture_activity();
create trigger event_activity after update on after_hours_private.scene_events for each row execute function after_hours_private.capture_activity();
create trigger invitation_activity after insert on after_hours_private.scene_invites for each row execute function after_hours_private.capture_activity();

create function after_hours_private.incoming(u uuid)
returns table(id uuid,category text,label text,detail text,link text,created timestamptz,seen boolean)
language sql stable set search_path='' as $$
 select a.id,a.category,case when a.category='Safety' then a.label else
 (case when a.actor=e.host and s.name is not null then s.name
       when e.host=u and e.mode='open' then 'Someone' else p.display_name end)||' '||a.label end,
 case a.category when 'Wall' then left(i.body,120) when 'Scene' then e.title else 'Review community guidelines or appeal' end,
 case a.category when 'Wall' then '/wall?post='||i.root when 'Scene' then '/events?event='||e.id else '/activity?view=help' end,
 a.created,a.seen from after_hours_private.alerts a
 left join public.ah_profiles p on p.user_id=a.actor
 left join after_hours_private.wall_items i on a.category='Wall' and a.subject=i.id
 left join after_hours_private.scene_events e on a.category='Scene' and a.subject=e.id
 left join after_hours_private.scene_societies s on s.id=e.society
 where a.owner_id=u and (a.category='Safety' or (after_hours_private.scene_member(u)
 and after_hours_private.scene_member(a.actor) and not after_hours_private.scene_blocked(u,a.actor)
 and ((a.category='Wall' and i.id is not null and after_hours_private.wall_visible(u,i))
 or (a.category='Scene' and e.id is not null and after_hours_private.scene_audience(u,e)
 and (a.label='invited you to' or exists(select from after_hours_private.scene_responses r where r.event=e.id
 and r.uid=case when e.host=u then a.actor else u end and r.answer='yes'
 and (r.state<>'declined' or a.label='declined your request')))))))
$$;
revoke all on function after_hours_private.incoming(uuid) from public,anon,authenticated,service_role;
-- Only references for reports. No routine access to chat content.
create function after_hours_private.collect_report() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_table_name='wall_reports' then
  insert into after_hours_private.cases(id,reporter,target,category,subject,reason,created)
   select new.id,new.actor,author,case when root is null then 'Wall' else 'Comment' end,id,new.kind||' · '||new.reason,new.created
   from after_hours_private.wall_items where id=new.item;
 elsif tg_table_name='scene_reports' then
  insert into after_hours_private.cases(id,reporter,target,category,subject,reason,created)
   select new.id,new.actor,coalesce(c.uid,e.host),case when c.id is null then 'Event' else 'Event comment' end,
   new.subject,new.reason,new.created from after_hours_private.scene_events e left join after_hours_private.scene_comments c
   on c.id=new.subject and c.event=e.id where e.id=new.event;
 elsif new.kind='report' then
  insert into after_hours_private.cases(reporter,target,category,subject,reason,created)
   values(new.actor,new.target,'Profile',new.target,coalesce(new.reason,'Profile report'),new.created_at);
 end if;
 return new;
end $$;
revoke all on function after_hours_private.collect_report() from public,anon,authenticated,service_role;
create trigger wall_case after insert on after_hours_private.wall_reports for each row execute function after_hours_private.collect_report();
create trigger event_case after insert on after_hours_private.scene_reports for each row execute function after_hours_private.collect_report();
create trigger profile_case after insert on after_hours_private.rv_actions for each row when(new.kind='report') execute function after_hours_private.collect_report();
insert into after_hours_private.cases(id,reporter,target,category,subject,reason,created)
 select r.id,r.actor,i.author,case when i.root is null then 'Wall' else 'Comment' end,i.id,r.kind||' · '||r.reason,r.created
 from after_hours_private.wall_reports r join after_hours_private.wall_items i on i.id=r.item
 union all select r.id,r.actor,coalesce(c.uid,e.host),case when c.id is null then 'Event' else 'Event comment' end,
 r.subject,r.reason,r.created from after_hours_private.scene_reports r join after_hours_private.scene_events e on e.id=r.event
 left join after_hours_private.scene_comments c on c.id=r.subject and c.event=e.id
 union all select gen_random_uuid(),actor,target,'Profile',target,coalesce(reason,'Profile report'),created_at
 from after_hours_private.rv_actions where kind='report';

create function public.ah_activity(who uuid,op text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 admin_ok boolean; k uuid:=(payload->>'id')::uuid; item after_hours_private.cases%rowtype;
 txt text:=btrim(payload->>'text'); choice text:=payload->>'choice'; result jsonb; evidence text;
 peer uuid; status_text text; seqno bigint; media_path text; media_bucket text;
begin
 if not after_hours_private.pilot_member(who) then return '{"error":"denied"}'; end if;
 select exists(select from after_hours_private.moderators m where m.uid=who and m.expires>now())
  and after_hours_private.scene_member(who) into admin_ok;
 if op='count' then
  return jsonb_build_object('unread',(select count(*) from after_hours_private.incoming(who) where not seen));
 elsif op='read' then
  select coalesce(jsonb_agg(to_jsonb(n) order by n.created desc,n.id),'[]') into result from after_hours_private.incoming(who) n;
  return jsonb_build_object('items',result,'moderator',admin_ok,
   'restriction',(select explanation from after_hours_private.restrictions where uid=who and until_at>now()),
   'requests',(select coalesce(jsonb_agg(jsonb_build_object('category',category,'created',created,'decision',decision) order by created desc),'[]')
   from after_hours_private.cases where reporter=who and category in ('Appeal','Deletion')));
 elsif op in ('seen','seenAll') then
  update after_hours_private.alerts set seen=true where owner_id=who and not seen and (op='seenAll' or id=k)
   and id in(select n.id from after_hours_private.incoming(who) n);
  return '{"ok":true}';
 elsif op in ('appeal','deletion','message') then
  if txt is null or length(txt) not between 3 and 500 then return '{"error":"invalid"}'; end if;
  perform 1 from public.ah_profiles where user_id=who for update;
  if (select count(*) from after_hours_private.cases where reporter=who and created>now()-interval '10 minutes')>=10
   then return '{"error":"slow"}'; end if;
  if op='message' then
   seqno:=(payload->>'seq')::bigint;
   select r.peer into peer from after_hours_private.rv_open r join after_hours_private.rv_messages m
    on m.thread=r.thread and m.author=r.peer and m.seq=seqno and m.seq>r.cleared
    where r.owner_id=who and r.thread=k;
   if not found then return '{"error":"denied"}'; end if;
   insert into after_hours_private.cases(reporter,target,category,subject,message_seq,reason)
    values(who,peer,'Message',k,seqno,txt) on conflict do nothing;
  else
   status_text:=case when op='appeal' then 'Appeal' else 'Deletion' end;
   if exists(select from after_hours_private.cases where reporter=who and category=status_text and resolved is null)
    then return '{"error":"pending"}'; end if;
   insert into after_hours_private.cases(reporter,target,category,reason) values(who,who,status_text,txt);
  end if;
  return '{"ok":true}';
 end if;
 if not admin_ok then return '{"error":"denied"}'; end if;
 if op='queue' then
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'category',c.category,'created',c.created,
   'reporter',r.display_name,'target',p.display_name,'reason',c.reason,'assigned',a.display_name,'mine',c.assigned=who,
   'outcome',c.outcome,'decision',c.decision,'resolved',c.resolved)
   order by c.resolved nulls first,c.created desc),'[]')
   into result from after_hours_private.cases c join public.ah_profiles p on p.user_id=c.target
   join public.ah_profiles r on r.user_id=c.reporter left join public.ah_profiles a on a.user_id=c.assigned
   where c.reporter<>who and c.target<>who;
  return jsonb_build_object('cases',result,'stats',jsonb_build_object(
   'Accounts',(select count(*) from auth.users where deleted_at is null),
   'Verified',(select count(*) from auth.users where deleted_at is null and email_confirmed_at is not null),
   'Eligible',(select count(*) from public.ah_profiles where after_hours_private.scene_member(user_id)),
   'Dating profiles',(select count(*) from after_hours_private.rv_profiles),
   'Events',(select count(*) from after_hours_private.scene_events where not removed),
   'Posts',(select count(*) from after_hours_private.wall_items where root is null and not deleted and not removed),
   'Restricted',(select count(*) from after_hours_private.restrictions where until_at>now())));
 end if;
 select * into item from after_hours_private.cases where id=k and target<>who and reporter<>who and resolved is null for update;
 if not found then return '{"error":"unavailable"}'; end if;
 if op='claim' then
  if item.assigned is not null and item.assigned<>who and exists(select from after_hours_private.moderators
    where uid=item.assigned and expires>now() and after_hours_private.scene_member(uid)) then return '{"error":"taken"}'; end if;
  update after_hours_private.cases set assigned=who where id=k;
 elsif item.assigned is distinct from who then return '{"error":"denied"}';
 elsif op='release' then
  update after_hours_private.cases set assigned=null where id=k;
 elsif op in ('evidence','media') then
  case item.category
  when 'Wall','Comment' then
   select body,picture,'ah-wall' into evidence,media_path,media_bucket from after_hours_private.wall_items
    where id=item.subject and author=item.target;
  when 'Event' then
   select title||' · '||body,media,'ah-scene' into evidence,media_path,media_bucket from after_hours_private.scene_events
    where id=item.subject and host=item.target;
  when 'Event comment' then
   select body into evidence from after_hours_private.scene_comments where id=item.subject and uid=item.target;
  when 'Message' then
   select body into evidence from after_hours_private.rv_messages
    where seq=item.message_seq and thread=item.subject and author=item.target;
  when 'Profile' then
   select concat_ws(' · ',details->>'bio',details->>'answer',details->>'answer2') into evidence
   from after_hours_private.rv_profiles where uid=item.target;
  else evidence:=item.reason;
  end case;
  insert into after_hours_private.actions_log(operator_id,subject,action) values(who,k,op);
  if op='media' then
   if media_path is null then return '{"error":"unavailable"}'; end if;
   return jsonb_build_object('path',media_path,'bucket',media_bucket);
  end if;
  return jsonb_build_object('detail',coalesce(evidence,'No longer available'),'media',media_path is not null);
 elsif op='resolve' then
  if not exists(select from after_hours_private.actions_log l where l.operator_id=who and l.subject=k and l.action='evidence')
    then return '{"error":"denied"}'; end if;
  if txt is null or length(txt) not between 5 and 500 or choice is null then return '{"error":"invalid"}'; end if;
  perform 1 from public.ah_profiles where user_id=item.target for update;
  if item.category in ('Deletion','Appeal') and choice not in ('respond','restore') then return '{"error":"invalid"}';end if;
  if choice='remove' then
   case item.category
   when 'Wall','Comment' then update after_hours_private.wall_items set removed=true where id=item.subject and author=item.target;
   when 'Event' then update after_hours_private.scene_events set removed=true where id=item.subject and host=item.target;
   when 'Event comment' then update after_hours_private.scene_comments set removed=true where id=item.subject and uid=item.target;
   when 'Profile' then update after_hours_private.rv_profiles set active=false,approved=false where uid=item.target;
   else return '{"error":"invalid"}';
   end case;
   if not found then return '{"error":"unavailable"}'; end if;
   status_text:='A moderator removed your content. ';
  elsif choice in ('suspend','ban') then
   if exists(select from after_hours_private.moderators where uid=item.target and expires>now()) then return '{"error":"denied"}'; end if;
   status_text:=case when choice='ban' then 'Community access banned. ' else 'Community access suspended for 7 days. ' end;
   insert into after_hours_private.restrictions(uid,until_at,explanation)
    values(item.target,case when choice='ban' then 'infinity'::timestamptz else now()+interval '7 days' end,status_text||txt)
    on conflict(uid) do update set until_at=excluded.until_at, explanation=excluded.explanation
     where after_hours_private.restrictions.until_at<=excluded.until_at;
   if not found then return '{"error":"invalid"}'; end if;
  elsif choice='restore' and item.category='Appeal' then
   delete from after_hours_private.restrictions where uid=item.target;
   if not found then return '{"error":"invalid"}'; end if;
   status_text:='Community access restored. ';
  elsif choice='respond' and item.category in ('Appeal','Deletion') then status_text:='Response to your request. ';
  elsif choice='dismiss' then status_text:=null;
  else return '{"error":"invalid"}'; end if;
  if status_text is not null then
   insert into after_hours_private.alerts(owner_id,category,label) values(item.target,'Safety',status_text||txt);
  end if;
  update after_hours_private.cases set resolved=clock_timestamp(),outcome=choice,decision=txt where id=k;
 else return '{"error":"invalid"}';
 end if;
 insert into after_hours_private.actions_log(operator_id,subject,action,note) values(who,k,case when op='resolve' then choice else op end,txt);
 return '{"ok":true}';
end $$;
revoke all on function public.ah_activity(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ah_activity(uuid,text,jsonb) to service_role;
