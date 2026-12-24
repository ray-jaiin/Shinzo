-- M7. Only the Next server may execute the RPC. No browser grants or seed data.
create table after_hours_private.scene_societies(
 id uuid primary key default gen_random_uuid(), name text not null unique check(length(name) between 2 and 60),
 verified boolean not null default false, description text not null default '', category text not null default ''
);
create table after_hours_private.scene_admins(
 society uuid references after_hours_private.scene_societies on delete cascade,
 uid uuid references public.ah_profiles on delete cascade, primary key(society,uid)
);
create index scene_admin_user on after_hours_private.scene_admins(uid);
create table after_hours_private.scene_events(
 id uuid primary key default gen_random_uuid(), host uuid not null references public.ah_profiles on delete cascade,
 society uuid references after_hours_private.scene_societies, token uuid not null, unique(host,token),
 title text not null check(length(btrim(title)) between 2 and 90), place text not null check(length(btrim(place)) between 1 and 110),
 body text not null check(length(body)<=800), category text not null check(length(category) between 1 and 35),
 starts timestamptz not null, mode text not null check(mode in ('open','approval','invite')),
 capacity int check(capacity between 1 and 10000), media text, created timestamptz not null default now(),
 revision uuid not null default gen_random_uuid(), cancelled boolean not null default false,
 closed boolean not null default false, removed boolean not null default false
);
create index scene_timeline on after_hours_private.scene_events(starts);
create index scene_org on after_hours_private.scene_events(society);
create table after_hours_private.scene_codes(
 uid uuid primary key references public.ah_profiles on delete cascade, code uuid unique not null default gen_random_uuid()
);
create table after_hours_private.scene_invites(
 event uuid references after_hours_private.scene_events on delete cascade, uid uuid references public.ah_profiles on delete cascade,
 ref uuid not null unique default gen_random_uuid(), primary key(event,uid)
);
create index scene_invitee on after_hours_private.scene_invites(uid);
create table after_hours_private.scene_responses(
 event uuid references after_hours_private.scene_events on delete cascade, uid uuid references public.ah_profiles on delete cascade,
 answer text not null check(answer in ('yes','no')), state text not null check(state in ('pending','approved','declined','no')),
 ref uuid unique not null default gen_random_uuid(), primary key(event,uid), check((answer='no')=(state='no'))
);
create index scene_respondent on after_hours_private.scene_responses(uid);
create table after_hours_private.scene_comments(
 id uuid primary key default gen_random_uuid(), event uuid not null references after_hours_private.scene_events on delete cascade,
 uid uuid not null references public.ah_profiles on delete cascade, body text not null check(length(btrim(body)) between 1 and 400),
 created timestamptz not null default now(), token uuid not null, unique(uid,token), removed boolean not null default false
);
create index scene_discussion on after_hours_private.scene_comments(event,created);
create table after_hours_private.scene_blocks(
 actor uuid references public.ah_profiles on delete cascade, target uuid references public.ah_profiles on delete cascade,
 primary key(actor,target), check(actor<>target)
);
create index scene_blocked on after_hours_private.scene_blocks(target);
create table after_hours_private.scene_reports(
 id uuid primary key default gen_random_uuid(), event uuid not null references after_hours_private.scene_events on delete cascade,
 actor uuid not null references public.ah_profiles on delete cascade, subject uuid not null,
 reason text not null check(length(reason) between 2 and 80), created timestamptz not null default now(),
 unique(event,actor,subject)
);
do $$
declare t text;
begin
 foreach t in array array['scene_societies','scene_admins','scene_events','scene_codes','scene_invites',
 'scene_responses','scene_comments','scene_blocks','scene_reports'] loop
   execute format('alter table after_hours_private.%I enable row level security',t);
   execute format('revoke all on after_hours_private.%I from public,anon,authenticated',t);
 end loop;
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('ah-scene','ah-scene',false,2097152,array['image/webp']);
create policy scene_media_fence on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id<>'ah-scene') with check(bucket_id<>'ah-scene');

create function after_hours_private.scene_member(u uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.ah_profiles p join auth.users a on a.id=p.user_id
  where p.user_id=u and p.complete and a.email_confirmed_at is not null and a.deleted_at is null
  and (a.banned_until is null or a.banned_until<=now()) and after_hours_private.approved(a.email))
$$;
create function after_hours_private.scene_blocked(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from after_hours_private.scene_blocks where (actor=a and target=b) or (actor=b and target=a))
 or exists(select from after_hours_private.rv_actions where kind in ('block','report') and
 ((actor=a and target=b) or (actor=b and target=a)))
$$;
create function after_hours_private.scene_manager(w uuid,e after_hours_private.scene_events)
 returns boolean language sql stable set search_path='' as $$
 select case when e.society is null then e.host=w else exists(select from after_hours_private.scene_admins a
 join after_hours_private.scene_societies s on s.id=a.society where a.uid=w and s.id=e.society and s.verified) end
$$;
create function after_hours_private.scene_audience(w uuid,e after_hours_private.scene_events)
 returns boolean language sql stable set search_path='' as $$
 select not e.removed and after_hours_private.scene_member(e.host)
 and (e.society is null or after_hours_private.scene_manager(e.host,e))
 and not after_hours_private.scene_blocked(w,e.host)
 and (e.mode<>'invite' or after_hours_private.scene_manager(w,e) or
 exists(select from after_hours_private.scene_invites i where i.event=e.id and i.uid=w))
$$;
create function after_hours_private.scene_details(w uuid,e after_hours_private.scene_events)
 returns boolean language sql stable set search_path='' as $$
 select e.mode<>'approval' or after_hours_private.scene_manager(w,e)
 or exists(select from after_hours_private.scene_responses r where r.event=e.id and r.uid=w and r.state='approved')
$$;
revoke all on function after_hours_private.scene_member(uuid),after_hours_private.scene_blocked(uuid,uuid),
 after_hours_private.scene_manager(uuid,after_hours_private.scene_events),
 after_hours_private.scene_audience(uuid,after_hours_private.scene_events),
 after_hours_private.scene_details(uuid,after_hours_private.scene_events) from public,anon,authenticated,service_role;

create function public.ah_scene(who uuid,op text,payload jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 e after_hours_private.scene_events%rowtype; item uuid:=(payload->>'id')::uuid;
 org uuid:=(payload->>'society')::uuid; peer uuid; ticket uuid:=(payload->>'ref')::uuid;
 pick text:=payload->>'choice'; outcome text; start_at timestamptz:=(payload->>'start')::timestamptz;
 cap int:=(payload->>'capacity')::int; previous text; list jsonb; managed boolean; fullview boolean;
 current_answer text; count_yes int; code_value uuid;
begin
 if not after_hours_private.scene_member(who) then return '{"error":"denied"}'; end if;
 if op='read' then
  select coalesce(jsonb_agg(data order by at_time),'[]') into list from (
   select x.starts at_time,jsonb_strip_nulls(jsonb_build_object(
    'id',x.id,'title',x.title,'start',x.starts,'created',x.created,'category',x.category,
    'author',coalesce(s.name,p.display_name),'society',s.id,'description',s.description,
    'mode',x.mode,'capacity',x.capacity,'revision',x.revision,'cancelled',x.cancelled,'closed',x.closed,
    'manager',v.mgr,'visible',v.details,'choice',r.answer,'status',r.state,'yes',c.y,'no',c.n,'going',c.g,
    'place',case when v.details then x.place end,'body',case when v.details then x.body end,
    'image',v.details and x.media is not null,
    'comments',case when item=x.id and v.details then (select coalesce(jsonb_agg(jsonb_build_object(
       'id',m.id,'author',b.display_name,'mine',m.uid=who,'text',m.body,'created',m.created) order by m.created),'[]')
       from after_hours_private.scene_comments m join public.ah_profiles b on b.user_id=m.uid
       where m.event=x.id and not m.removed and after_hours_private.scene_member(m.uid)
       and not after_hours_private.scene_blocked(who,m.uid) and not after_hours_private.scene_blocked(x.host,m.uid)) end,
    'requests',case when item=x.id and v.mgr and x.mode='approval' then
       (select coalesce(jsonb_agg(jsonb_build_object('ref',q.ref,'name',b.display_name,'state',q.state) order by b.display_name),'[]')
        from after_hours_private.scene_responses q join public.ah_profiles b on b.user_id=q.uid where q.event=x.id and q.answer='yes'
        and after_hours_private.scene_member(q.uid) and not after_hours_private.scene_blocked(who,q.uid)
        and not after_hours_private.scene_blocked(x.host,q.uid)) end,
    'invites',case when item=x.id and v.mgr and x.mode='invite' then
       (select coalesce(jsonb_agg(jsonb_build_object('ref',i.ref,'name',b.display_name)),'[]')
        from after_hours_private.scene_invites i join public.ah_profiles b on b.user_id=i.uid where i.event=x.id
        and after_hours_private.scene_member(i.uid) and not after_hours_private.scene_blocked(who,i.uid)
        and not after_hours_private.scene_blocked(x.host,i.uid)) end
   )) data
   from after_hours_private.scene_events x join public.ah_profiles p on p.user_id=x.host
   left join after_hours_private.scene_societies s on s.id=x.society
   left join after_hours_private.scene_responses r on r.event=x.id and r.uid=who
   cross join lateral (select after_hours_private.scene_manager(who,x) mgr, after_hours_private.scene_details(who,x) details) v
   cross join lateral (select count(*) filter(where z.answer='yes') y,count(*) filter(where z.answer='no') n,
     count(*) filter(where z.state='approved') g from after_hours_private.scene_responses z where z.event=x.id
     and after_hours_private.scene_member(z.uid) and not after_hours_private.scene_blocked(z.uid,x.host)) c
   where after_hours_private.scene_audience(who,x) and (case when item is not null then x.id=item
     else x.starts>now()-interval '2 hours' or v.mgr or r.answer='yes' end)
  ) feed;
  if item is not null and jsonb_array_length(list)=0 then return '{"error":"unavailable"}'; end if;
  return jsonb_build_object('events',list,'now',clock_timestamp(),'societies',(
    select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name)),'[]') from after_hours_private.scene_societies s
    join after_hours_private.scene_admins a on a.society=s.id where s.verified and a.uid=who));
 end if;
 if op='code' then
  insert into after_hours_private.scene_codes(uid) values(who) on conflict do nothing;
  select code into code_value from after_hours_private.scene_codes where uid=who;
  return jsonb_build_object('code',code_value);
 end if;
 if op='create' then
  if org is not null and not exists(select from after_hours_private.scene_admins a
   join after_hours_private.scene_societies s on a.society=s.id where a.uid=who and a.society=org and s.verified)
   then return '{"error":"denied"}'; end if;
  if start_at<=clock_timestamp() then return '{"error":"past"}'; end if;
  insert into after_hours_private.scene_events(host,society,title,place,starts,category,mode,body,capacity,media,token)
   values(who,org,payload->>'title',payload->>'place',start_at,payload->>'category',payload->>'mode',
     payload->>'body',cap,payload->>'media',(payload->>'token')::uuid)
   on conflict(host,token) do nothing returning id into item;
  if item is null then
    select id into item from after_hours_private.scene_events where host=who and token=(payload->>'token')::uuid;
    return jsonb_build_object('id',item,'duplicate',true);
  end if;
  return jsonb_build_object('id',item);
 end if;
 select * into e from after_hours_private.scene_events where id=item for update;
 if not found or not after_hours_private.scene_audience(who,e) then return '{"error":"unavailable"}'; end if;
 managed:=after_hours_private.scene_manager(who,e);
 fullview:=after_hours_private.scene_details(who,e);
 if op='image' then
   if not fullview or e.media is null or (payload->>'revision')::uuid is distinct from e.revision then return '{"error":"unavailable"}'; end if;
   return jsonb_build_object('path',e.media);
 end if;
 if op in ('block','report') then
   peer:=e.host;
   if ticket is not null then
    select uid into peer from after_hours_private.scene_comments where id=ticket and event=item and not removed;
    if not fullview or peer is null or after_hours_private.scene_blocked(who,peer) then return '{"error":"unavailable"}'; end if;
   end if;
   if who=peer then return '{"error":"denied"}'; end if;
   if op='block' then
    insert into after_hours_private.scene_blocks values(who,peer) on conflict do nothing;
   else
    insert into after_hours_private.scene_reports(event,actor,subject,reason) values(item,who,coalesce(ticket,item),payload->>'reason') on conflict do nothing;
   end if;
   return '{"ok":true}';
 end if;
 if (payload->>'revision')::uuid is distinct from e.revision then return '{"error":"changed"}'; end if;
 if e.cancelled or e.starts+interval '2 hours'<=clock_timestamp() then return '{"error":"ended"}'; end if;
 if op='comment' then
  if not fullview then return '{"error":"denied"}'; end if;
  insert into after_hours_private.scene_comments(event,uid,body,token) values(item,who,payload->>'text',(payload->>'token')::uuid)
   on conflict(uid,token) do nothing;
  return '{"ok":true}';
 end if;
 select count(*) into count_yes from after_hours_private.scene_responses z where z.event=item and z.state='approved'
   and after_hours_private.scene_member(z.uid) and not after_hours_private.scene_blocked(e.host,z.uid);
 if op='respond' then
  if managed then return '{"error":"denied"}'; end if;
  select answer into current_answer from after_hours_private.scene_responses where event=item and uid=who;
  if pick is null or pick not in ('yes','no','withdraw') then return '{"error":"invalid"}'; end if;
  if pick=current_answer then return '{"ok":true}'; end if;
  if pick='withdraw' then
    delete from after_hours_private.scene_responses where event=item and uid=who;
  else
    if e.closed then return '{"error":"closed"}'; end if;
    outcome:=case when pick='no' then 'no' when e.mode='approval' then 'pending' else 'approved' end;
    if outcome='approved' and count_yes>=e.capacity then return '{"error":"full"}'; end if;
    insert into after_hours_private.scene_responses(event,uid,answer,state) values(item,who,pick,outcome)
    on conflict(event,uid) do update set answer=excluded.answer,state=excluded.state,ref=gen_random_uuid();
  end if;
  return '{"ok":true}';
 end if;
 if not managed then return '{"error":"denied"}'; end if;
 if op='cancel' then
   update after_hours_private.scene_events set cancelled=true,revision=gen_random_uuid() where id=item;
 elsif op='registration' then
   update after_hours_private.scene_events set closed=(payload->>'closed')::boolean,revision=gen_random_uuid() where id=item;
 elsif op='edit' then
   if start_at<=clock_timestamp() then return '{"error":"past"}'; end if;
   if cap<count_yes then return '{"error":"capacity"}'; end if;
   previous:=e.media;
   update after_hours_private.scene_events set title=payload->>'title',place=payload->>'place',starts=start_at,
    category=payload->>'category',body=payload->>'body',capacity=cap,revision=gen_random_uuid(),
    media=case when payload ? 'media' then payload->>'media' else media end where id=item;
   if payload ? 'media' then return jsonb_build_object('old',previous); end if;
 elsif op='review' and e.mode='approval' then
   if pick not in ('approved','declined') or pick is null then return '{"error":"invalid"}'; end if;
   select uid into peer from after_hours_private.scene_responses where event=item and ref=ticket and answer='yes';
   if peer is null or not after_hours_private.scene_member(peer) or after_hours_private.scene_blocked(who,peer)
    or after_hours_private.scene_blocked(e.host,peer) then return '{"error":"unavailable"}'; end if;
   if pick='approved' and count_yes>=e.capacity then return '{"error":"full"}'; end if;
   update after_hours_private.scene_responses set state=pick,ref=gen_random_uuid() where event=item and ref=ticket;
 elsif op='invite' and e.mode='invite' then
   select uid into peer from after_hours_private.scene_codes where code=ticket;
   if peer is null or not after_hours_private.scene_member(peer) or after_hours_private.scene_manager(peer,e)
     or after_hours_private.scene_blocked(who,peer) or after_hours_private.scene_blocked(e.host,peer)
     then return '{"error":"unavailable"}'; end if;
   insert into after_hours_private.scene_invites(event,uid) values(item,peer) on conflict do nothing;
 elsif op='revoke' and e.mode='invite' then
   delete from after_hours_private.scene_invites where event=item and ref=ticket returning uid into peer;
   if peer is null then return '{"error":"unavailable"}'; end if;
   delete from after_hours_private.scene_responses where event=item and uid=peer;
 else return '{"error":"invalid"}'; end if;
 return '{"ok":true}';
end $$;
revoke all on function public.ah_scene(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ah_scene(uuid,text,jsonb) to service_role;
