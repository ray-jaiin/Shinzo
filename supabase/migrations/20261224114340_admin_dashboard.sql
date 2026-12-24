-- The service can only invoke the entry point. No initial administrator or reviewer.
create schema ah_staff;
revoke all on schema ah_staff from public, anon, authenticated, service_role;
grant usage on schema ah_staff to service_role;

create table ah_staff.administrators(
 uid uuid primary key references after_hours_private.moderators on delete cascade,
 expires timestamptz not null
);
create table ah_staff.handles(
 uid uuid primary key references public.ah_profiles on delete cascade,
 ref uuid unique not null default gen_random_uuid()
);
create table ah_staff.reviews(
 applicant uuid primary key references after_hours_private.rv_profiles on delete cascade,
 reviewer uuid not null references ah_staff.administrators on delete cascade,
 ticket uuid not null unique default gen_random_uuid(),
 revision uuid not null, expires timestamptz not null,
 loaded integer not null default 0, check(applicant<>reviewer)
);
create index staff_reviewer on ah_staff.reviews(reviewer);
alter table ah_staff.administrators enable row level security;
alter table ah_staff.handles enable row level security;
alter table ah_staff.reviews enable row level security;
revoke all on all tables in schema ah_staff from public,anon,authenticated,service_role;

-- Cancelling and then resubmitting the same profile also invalidates an open review.
create function ah_staff.expire_review() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from ah_staff.reviews where applicant=new.uid;
 return new;
end $$;
revoke all on function ah_staff.expire_review() from public,anon,authenticated,service_role;
create trigger rv_expire_review after update of active,approved,revision,photos,details
 on after_hours_private.rv_profiles for each row execute function ah_staff.expire_review();

create function ah_staff.authorised(w uuid) returns boolean language sql stable set search_path='' as $$
 select after_hours_private.scene_member(w) and exists(
  select from ah_staff.administrators a join after_hours_private.moderators m using(uid)
  where a.uid=w and least(a.expires,m.expires)>now())
$$;
revoke all on function ah_staff.authorised(uuid) from public,anon,authenticated,service_role;

create function ah_staff.dashboard(who uuid,op text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 k uuid; other uuid; target_id uuid; lookup text; note_text text; label_text text;
 d after_hours_private.rv_profiles%rowtype; ticket_row ah_staff.reviews%rowtype;
 org after_hours_private.scene_societies%rowtype;
 slot_no int; res jsonb; people jsonb; deadline timestamptz;
begin
 if not ah_staff.authorised(who) then return '{"error":"denied"}'; end if;
 if op='check' then return '{"ok":true}'; end if;
 k:=(payload->>'id')::uuid;
 other:=(payload->>'person')::uuid;
 note_text:=btrim(payload->>'note');
 lookup:=btrim(payload->>'query');
 if op='overview' then
   select coalesce(jsonb_agg(jsonb_build_object('id',r.revision,'busy',coalesce(v.reviewer<>who,false))
     order by r.revision),'[]') into res
    from after_hours_private.rv_profiles r left join ah_staff.reviews v on v.applicant=r.uid
      and v.expires>now() and ah_staff.authorised(v.reviewer)
    where r.active and not r.approved and r.uid<>who and after_hours_private.scene_member(r.uid);
   return jsonb_build_object('pending',res,'stats',jsonb_build_object(
    'registered',(select count(*) from auth.users where deleted_at is null),
    'verified',(select count(*) from auth.users where email_confirmed_at is not null and deleted_at is null),
    'eligible',(select count(*) from public.ah_profiles where after_hours_private.scene_member(user_id)),
    'writers',(select case when count(*)>=5 then count(*) end from (
       select author from after_hours_private.wall_items where not deleted and not removed and
        created>=((now() at time zone 'Asia/Kolkata')::date-6)::timestamp at time zone 'Asia/Kolkata'
       union select host from after_hours_private.scene_events where not cancelled and not removed and
        created>=((now() at time zone 'Asia/Kolkata')::date-6)::timestamp at time zone 'Asia/Kolkata'
       union select uid from after_hours_private.scene_comments where not removed and
        created>=((now() at time zone 'Asia/Kolkata')::date-6)::timestamp at time zone 'Asia/Kolkata'
    ) participants),
    'dating',(select count(*) from after_hours_private.rv_profiles),
    'events',(select count(*) from after_hours_private.scene_events where not removed),
    'posts',(select count(*) from after_hours_private.wall_items where root is null and not deleted and not removed),
    'restricted',(select count(*) from after_hours_private.restrictions where until_at>now()),
    'reports',(select count(*) from after_hours_private.cases where resolved is null and reporter<>who and target<>who),
    'societies',(select count(*) from after_hours_private.scene_societies where verified)
   ));
 end if;
 if op='history' then
   select coalesce(jsonb_agg(jsonb_build_object('action',l.action,'created',l.created) order by l.id desc),'[]')
   into res from (select id,action,created from after_hours_private.actions_log where operator_id=who
      and action not in ('lookup','media','photo') order by id desc limit 40) l;
   return jsonb_build_object('history',res);
 end if;

 if op in ('open','photo','received','release','approve','return') then
   select * into d from after_hours_private.rv_profiles
     where revision=k and active and not approved and uid<>who for update;
   if not found or not after_hours_private.scene_member(d.uid) then return '{"error":"stale"}';end if;
   select * into ticket_row from ah_staff.reviews where applicant=d.uid for update;
   if op='open' then
    if ticket_row.expires>now() and ticket_row.reviewer<>who and ah_staff.authorised(ticket_row.reviewer)
       then return '{"error":"busy"}'; end if;
    insert into ah_staff.reviews(applicant,reviewer,revision,expires)
      values(d.uid,who,k,now()+interval '10 minutes')
      on conflict(applicant) do update set reviewer=who,revision=k,expires=excluded.expires,loaded=0,ticket=gen_random_uuid()
      returning * into ticket_row;
    insert into after_hours_private.actions_log(operator_id,subject,action) values(who,k,'open');
    return jsonb_build_object('review',jsonb_build_object('id',k,'ticket',ticket_row.ticket,'expires',ticket_row.expires,
     'prompts',jsonb_build_array(jsonb_build_array(d.details->'prompt',d.details->'answer'),
       jsonb_build_array(d.details->'prompt2',d.details->'answer2')),'captions',d.details->'captions'));
   end if;
   if ticket_row.reviewer is distinct from who or ticket_row.expires<=clock_timestamp()
      or ticket_row.ticket is distinct from (payload->>'ticket')::uuid or ticket_row.revision<>k
      then return '{"error":"stale"}';end if;
   if op in ('photo','received') then
     slot_no:=(payload->>'slot')::int;
     if slot_no is null or slot_no not between 1 and 3
       or split_part(d.photos[slot_no],'/',1)<>d.uid::text then return '{"error":"invalid"}';end if;
     if op='received' then
       if d.photos[slot_no] is distinct from payload->>'path' then return '{"error":"stale"}';end if;
       update ah_staff.reviews set loaded=loaded | (1 << (slot_no-1)) where applicant=d.uid;
       insert into after_hours_private.actions_log(operator_id,subject,action,note) values(who,k,'photo',slot_no::text);
       return '{"ok":true}';
     end if;
     return jsonb_build_object('path',d.photos[slot_no]);
   elsif op='release' then
     delete from ah_staff.reviews where applicant=d.uid;
   elsif op='approve' then
     if ticket_row.loaded<>7 or payload->'confirmed' is distinct from 'true'::jsonb
      or (select count(distinct name) from storage.objects where bucket_id='ah-rendezvous' and name=any(d.photos))<>3
       then return '{"error":"incomplete"}';end if;
     update after_hours_private.rv_profiles set approved=true where uid=d.uid;
     insert into after_hours_private.alerts(owner_id,category,label) values(d.uid,'Safety','Your profile was approved. You can pause discovery at any time.');
   else
     if coalesce(length(note_text),0) not between 5 and 300 then return '{"error":"invalid"}';end if;
     update after_hours_private.rv_profiles set active=false,approved=false where uid=d.uid;
     insert into after_hours_private.alerts(owner_id,category,label) values(d.uid,'Safety','Changes requested. Your profile is hidden. '||note_text);
   end if;
   insert into after_hours_private.actions_log(operator_id,subject,action,note) values(who,k,op,note_text);
   return '{"ok":true}';
 end if;

 if op='lookup' then
   if coalesce(length(lookup),0) not between 2 and 60 then return '{"error":"invalid"}'; end if;
   if (select count(*) from after_hours_private.actions_log where operator_id=who and action='lookup'
       and created>now()-interval '1 minute')>=30 then return '{"error":"slow"}';end if;
   insert into after_hours_private.actions_log(operator_id,action) values(who,op);
   insert into ah_staff.handles(uid)
    select p.user_id from public.ah_profiles p where p.complete and p.user_id<>who
     and strpos(lower(p.display_name),lower(lookup))>0 order by p.display_name,p.user_id limit 21
    on conflict do nothing;
   select coalesce(jsonb_agg(to_jsonb(x) order by x.name,x.id),'[]') into res from (
     select h.ref id,p.display_name as name,p.programme,p.graduation_year as year,
       u.email_confirmed_at is not null as verified,after_hours_private.pilot_member(p.user_id) as eligible,
       exists(select from after_hours_private.moderators m where m.uid=p.user_id and m.expires>now()) as protected,
       case when r.until_at='infinity' then 'Banned' when r.until_at>now() then 'Suspended' end as restriction,
       coalesce((select jsonb_agg(s.name order by s.name) from after_hours_private.scene_admins a
         join after_hours_private.scene_societies s on s.id=a.society where a.uid=p.user_id),'[]') as groups
     from public.ah_profiles p join ah_staff.handles h on h.uid=p.user_id join auth.users u on u.id=p.user_id
     left join after_hours_private.restrictions r on r.uid=p.user_id and r.until_at>now()
     where p.complete and p.user_id<>who and u.deleted_at is null and strpos(lower(p.display_name),lower(lookup))>0
     order by p.display_name,p.user_id limit 21
   ) x;
   return jsonb_build_object('people',res);
 end if;
 if op in ('suspend','ban','restore','assign','revoke') then
   select p.user_id into target_id from public.ah_profiles p join ah_staff.handles h on h.uid=p.user_id
    where h.ref=other and p.user_id<>who and p.complete for update of p;
   if not found then return '{"error":"denied"}';end if;
 end if;
 if op in ('suspend','ban','restore') then
   if exists(select from after_hours_private.moderators where uid=target_id and expires>now())
     then return '{"error":"denied"}';end if;
   if coalesce(length(note_text),0) not between 5 and 300 then return '{"error":"invalid"}';end if;
   select until_at into deadline from after_hours_private.restrictions where uid=target_id and until_at>now();
   if op='restore' then
     if deadline is null or (case when deadline='infinity' then 'Banned' else 'Suspended' end)
       is distinct from payload->>'restriction' then return '{"error":"stale"}';end if;
     delete from after_hours_private.restrictions where uid=target_id;
     label_text:='Community access restored. ';
   else
     if deadline is not null then return '{"error":"stale"}';end if;
     label_text:=case when op='ban' then 'Community access banned. ' else 'Community access suspended for 7 days. ' end;
     insert into after_hours_private.restrictions(uid,until_at,explanation)
      values(target_id,case when op='ban' then 'infinity'::timestamptz else now()+interval '7 days' end,label_text||note_text)
      on conflict(uid) do update set until_at=excluded.until_at, explanation=excluded.explanation;
   end if;
   insert into after_hours_private.alerts(owner_id,category,label) values(target_id,'Safety',label_text||note_text);
   insert into after_hours_private.actions_log(operator_id,subject,action,note) values(who,target_id,op,note_text);
   return '{"ok":true}';
 end if;
 if op='groups' then
   insert into ah_staff.handles(uid) select distinct uid from after_hours_private.scene_admins on conflict do nothing;
   select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'verified',s.verified,
     'members',(select coalesce(jsonb_agg(jsonb_build_object('id',h.ref,'name',p.display_name,
     'year',p.graduation_year,'programme',p.programme,'self',a.uid=who) order by p.display_name),'[]')
     from after_hours_private.scene_admins a join public.ah_profiles p on p.user_id=a.uid
     join ah_staff.handles h on h.uid=a.uid where a.society=s.id)) order by lower(s.name)),'[]') into res
     from after_hours_private.scene_societies s;
   return jsonb_build_object('groups',res);
 end if;
 if op='create' then
   if coalesce(length(lookup),0) not between 2 and 60 then return '{"error":"invalid"}';end if;
   perform pg_advisory_xact_lock(13149,9);
   if exists(select from after_hours_private.scene_societies where lower(name)=lower(lookup)) then return '{"error":"duplicate"}';end if;
   insert into after_hours_private.scene_societies(name) values(lookup) returning id into k;
 elsif op in ('enable','pause','assign','revoke') then
   select * into org from after_hours_private.scene_societies where id=k for update;
   if not found then return '{"error":"stale"}';end if;
   if op in ('enable','pause') then
    if org.verified=(op='enable') then return '{"error":"stale"}';end if;
    if op='enable' and payload->'confirmed' is distinct from 'true'::jsonb then return '{"error":"invalid"}';end if;
    if exists(select from after_hours_private.scene_admins where society=k and uid=who) then return '{"error":"denied"}';end if;
    update after_hours_private.scene_societies set verified=(op='enable') where id=k;
   elsif op='assign' then
    if not after_hours_private.scene_member(target_id) or payload->'confirmed' is distinct from 'true'::jsonb
      then return '{"error":"invalid"}';end if;
    insert into after_hours_private.scene_admins(society,uid) values(k,target_id) on conflict do nothing;
    if not found then return '{"error":"duplicate"}';end if;
   else
    delete from after_hours_private.scene_admins where society=k and uid=target_id;
    if not found then return '{"error":"stale"}';end if;
   end if;
 else return '{"error":"invalid"}';end if;
 insert into after_hours_private.actions_log(operator_id,subject,action,note)
  values(who,k,op,case when op in ('assign','revoke') then other::text end);
 return '{"ok":true}';
end $$;
revoke all on function ah_staff.dashboard(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function ah_staff.dashboard(uuid,text,jsonb) to service_role;
create function public.ah_admin(who uuid,op text,payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select ah_staff.dashboard(who,op,payload)
$$;
revoke all on function public.ah_admin(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ah_admin(uuid,text,jsonb) to service_role;
