-- Shinzo M18. No identity backfill. Service only. Apply once on a clone.
begin;
create schema sz;
revoke all on schema sz from public,anon,authenticated,service_role;
set local search_path=pg_catalog,sz,after_hours_private,pg_temp;
create table sz.names(
 handle text primary key check(handle ~ '^[a-z][a-z0-9_]{2,23}$'),uid uuid references public.ah_profiles on delete set null,
 active boolean not null default true, actor uuid not null default gen_random_uuid(), accepted timestamptz not null default now());
create unique index current_name on sz.names(uid) where active;
create table sz.byline(scope uuid,uid uuid references public.ah_profiles on delete cascade,mode text check(mode in ('alias','name')) not null,primary key(scope,uid));
create table sz.holds(uid uuid primary key references public.ah_profiles on delete cascade,reason text not null);
create table sz.marks(uid uuid references public.ah_profiles on delete cascade,subject uuid,kind text,stamp timestamptz default now(),primary key(uid,subject,kind));
create table sz.preferences(uid uuid primary key references public.ah_profiles on delete cascade,quiet boolean not null default false,topics text[] not null default '{}');
create table sz.waiting(event uuid references scene_events on delete cascade,uid uuid references public.ah_profiles on delete cascade,joined timestamptz default clock_timestamp(),until_at timestamptz,primary key(event,uid));
create table sz.receipts(uid uuid references public.ah_profiles on delete cascade,token uuid,op text,digest bytea,result jsonb,stamp timestamptz default now(),primary key(uid,token));
create index receipt_time on sz.receipts(uid,stamp);
alter table scene_events add column finish timestamptz, add column starting int not null default 1 check(starting>=1), add column area text, add column notes text, add column s18 boolean default false not null;
alter table scene_comments add column squad uuid,add column private_chat boolean not null default false;
alter table wall_items add column topic text,add column deadline timestamptz,add column pinned uuid,add column closed boolean not null default false, add column plan uuid references scene_events on delete set null,
 add column answer text,add column edited timestamptz,add column attachment text,add column source_id uuid references wall_items on delete cascade,add column requests boolean not null default false, add column recap boolean not null default false,add column friendly boolean not null default false, add column game boolean not null default false;
alter table wall_answers add column prediction smallint;
create unique index one_link on wall_items(plan) where plan is not null;
create unique index one_quote on wall_items(author,source_id) where source_id is not null and not deleted;
create index subject_marks on sz.marks(subject,kind);
create index wall_topic on wall_items(topic,created desc) where not removed and not deleted;
create index participants on scene_responses(event,state);
create index scene_chat on scene_comments(event,squad,created desc);
create table sz.extra_messages(id uuid primary key default gen_random_uuid(),room uuid,author uuid references public.ah_profiles on delete cascade,body text not null check(length(body) between 1 and 500),created timestamptz default clock_timestamp(),removed boolean default false);
create table sz.pairs(id uuid primary key default gen_random_uuid(),origin uuid not null,starter uuid references public.ah_profiles on delete cascade,recipient uuid references public.ah_profiles on delete cascade,kind text check(kind in ('chat','friend')),state text default 'pending',unique(origin,starter,recipient,kind),check(starter<>recipient));
create table sz.groups(event uuid references scene_events on delete cascade,uid uuid references public.ah_profiles on delete cascade,squad uuid not null,primary key(event,uid));
create table sz.forms(id uuid primary key default gen_random_uuid(),event uuid references scene_events on delete cascade,kind text,questions jsonb not null,ends timestamptz,unique(event,kind));
create table sz.responses(form uuid references sz.forms on delete cascade,uid uuid references public.ah_profiles on delete cascade,answers jsonb not null,primary key(form,uid));
create table sz.notices(id uuid primary key default gen_random_uuid(),society uuid references scene_societies on delete cascade,kind text,copy text,expires timestamptz,approved boolean default false);
create table sz.poll_batch(item uuid primary key references wall_items on delete cascade,counts jsonb,n int,stamp timestamptz);
create table sz.ready(singleton boolean primary key check(singleton),started timestamptz default now());

create function sz.handle(u uuid) returns text language sql stable as $$
 select handle from sz.names where active and uid=u
$$;
create function sz.label(k uuid,u uuid) returns text language sql stable as $$
 select case when exists(select from sz.byline where scope=k and uid=u and mode='alias')
 then '@'||coalesce(sz.handle(u),'member') else (select display_name from public.ah_profiles where user_id=u) end
$$;
create function sz.identify(k uuid,u uuid,m text) returns void language plpgsql as $$
begin
 if sz.handle(u) is null then raise exception 'choose_handle'; end if;
 insert into sz.byline values(k,u,coalesce(m,'alias')) on conflict do nothing;
 if m is not null and not exists(select from sz.byline where uid=u and scope=k and mode=m) then raise exception 'locked';end if;
end $$;
create function sz.marked(w uuid,k uuid,t text) returns boolean language sql stable as $$
 select exists(select from sz.marks where uid=w and subject=k and kind=t)
$$;
create function sz.peer(w uuid,u uuid) returns boolean language sql stable as $$
 select ah17.available(w,u)
$$;
create function sz.plan_ok(w uuid,e after_hours_private.scene_events) returns boolean language sql stable as $$
 select e.id is not null and after_hours_private.scene_audience(w,e) and sz.peer(w,e.host) and not sz.marked(w,e.id,'hide')
$$;
create function sz.visible(w uuid,i after_hours_private.wall_items) returns boolean language sql stable as $$
 select i.id is not null and not i.deleted and not i.removed and sz.peer(w,i.author) and not sz.marked(w,i.id,'hide')
 and (i.plan is null or exists(select from after_hours_private.scene_events e where e.id=i.plan and sz.plan_ok(w,e)))
 and (i.source_id is null or exists(select from after_hours_private.wall_items s where s.id=i.source_id and not s.deleted and not s.removed and s.topic is distinct from 'Confession' and sz.peer(w,s.author) and not sz.marked(w,s.id,'hide')))
 and not exists(with recursive lineage as (
  select a.* from after_hours_private.wall_items a where a.id=coalesce(i.parent,i.root)
  union all select b.* from lineage l join after_hours_private.wall_items b on b.id=coalesce(l.parent,l.root)
 ) select from lineage a where a.deleted or a.removed or not sz.peer(w,a.author) or sz.marked(w,a.id,'hide')
 or (a.plan is not null and not exists(select from after_hours_private.scene_events e where e.id=a.plan and sz.plan_ok(w,e)))
 or (a.source_id is not null and not exists(select from after_hours_private.wall_items s where s.id=a.source_id and not s.deleted and not s.removed and sz.peer(w,s.author) and not sz.marked(w,s.id,'hide'))))
$$;
-- Never project a private UID, or join a named profile to an alias in notifications.
alter table wall_blocks add column ticket uuid unique default gen_random_uuid();
create or replace function after_hours_private.incoming(u uuid)
returns table(id uuid,category text,label text,detail text,link text,created timestamptz,seen boolean)
language sql stable set search_path='' as $$
 select a.id,a.category,case when a.category='Safety' then a.label else
 (case when a.actor=e.host and s.name is not null then s.name
       when e.host=u and e.mode='open' then 'Someone' else sz.label(coalesce(e.id,i.plan,(select coalesce(x.plan,x.id) from after_hours_private.wall_items x where x.id=i.root),i.id),a.actor) end)||' '||a.label end,
 case a.category when 'Wall' then left(i.body,120) when 'Scene' then e.title else 'Review community guidelines or appeal' end,
 case a.category when 'Wall' then '/wall?post='||coalesce(i.root,i.id) when 'Scene' then '/events?event='||e.id else '/activity?view=help' end,
 a.created,a.seen from after_hours_private.alerts a
 left join public.ah_profiles p on p.user_id=a.actor
 left join after_hours_private.wall_items i on a.category='Wall' and a.subject=i.id
 left join after_hours_private.scene_events e on a.category='Scene' and a.subject=e.id
 left join after_hours_private.scene_societies s on s.id=e.society
 where a.owner_id=u and (a.category='Safety' or not exists(select from sz.preferences where uid=u and quiet and a.label in ('published an update','posted results'))) and (a.category='Safety' or (sz.peer(u,a.actor) and after_hours_private.scene_member(u)
 and after_hours_private.scene_member(a.actor) and not after_hours_private.scene_blocked(u,a.actor)
 and ((a.category='Wall' and i.id is not null and sz.visible(u,i))
 or (a.category='Scene' and e.id is not null and sz.plan_ok(u,e)
 and (a.label in ('invited you to','starts soon','offered a place') or exists(select from after_hours_private.scene_responses r where r.event=e.id
 and r.uid=case when e.host=u then a.actor else u end and r.answer='yes'
 and (r.state<>'declined' or a.label='declined your request')))))))
$$;
create or replace function ah_staff.ah_activity(who uuid,op text,payload jsonb) returns jsonb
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
   'reporter','Member','target','Reported account','reason',c.reason,'assigned',a.display_name,'mine',c.assigned=who,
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
   select body,coalesce(picture,attachment),'ah-wall' into evidence,media_path,media_bucket from after_hours_private.wall_items
    where id=item.subject and author=item.target;
  when 'Event' then
   select title||' · '||body,media,'ah-scene' into evidence,media_path,media_bucket from after_hours_private.scene_events
    where id=item.subject and host=item.target;
  when 'Event comment' then
   select body into evidence from after_hours_private.scene_comments where id=item.subject and uid=item.target;
  when 'Message' then
   select body into evidence from after_hours_private.rv_messages
    where seq=item.message_seq and thread=item.subject and author=item.target;
  when 'Campus message' then
   select body into evidence from sz.extra_messages where id=item.subject;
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
   when 'Campus message' then update sz.extra_messages set removed=true where id=item.subject;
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
create or replace function ah17.dating(w uuid, action text, p jsonb) returns jsonb
 language plpgsql set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
declare
 me rv_profiles%rowtype; other rv_live%rowtype; pending replies%rowtype; room rv_open%rowtype;
 peer uuid; tid uuid:=(p->>'thread')::uuid; target_ref uuid:=(p->>'ref')::uuid;
 rev uuid:=(p->>'revision')::uuid; today date:=(now() at time zone 'Asia/Kolkata')::date;
 d jsonb; result jsonb; cards jsonb:='[]'; inbox jsonb; myfiles text[]; hashes text[]; n int; draft drafts%rowtype;
begin
 if tid is not null then
  select case when lo=w then hi else lo end into peer from rv_threads where id=tid and w in(lo,hi);
 elsif action in ('acceptReply','removeReply','blockReply','reportReply') then
  select sender into peer from replies where id=target_ref and recipient=w;
 else select uid into peer from rv_profiles where ref=target_ref; end if;
 if action not in ('read','inbox','chat','image') then
  perform 1 from public.ah_profiles where user_id in(w,peer) order by user_id for update;
 end if;
 select * into me from rv_profiles where uid=w;
 select * into draft from drafts where owner_id=w;
 if action='read' then
  for other in select * from deck(w) loop
   d:=jsonb_build_object('ref',other.ref,'revision',other.revision,'answers',prompts(other.details))
     ||rv_visible_info(other.details,other.programme);
   if other.details->'shareIntro'='true' then
    d:=d||jsonb_build_object('name',split_part(btrim(other.details->>'name'),' ',1),'interests',other.details->'interests');
   end if;
   cards:=cards||jsonb_build_array(d);
  end loop;
  return jsonb_build_object('active',coalesce(me.active,false),'approved',coalesce(me.approved,false),
   'details',case when me.uid is not null then me.details||jsonb_build_object('answers',prompts(me.details),'images',
    (select jsonb_agg(a.id order by i) from generate_series(1,3) i left join assets a on a.path=me.photos[i])) end,
   'programme',(select programme from public.ah_profiles where user_id=w),
   'revision',me.revision,'draft',draft.body,'version',draft.version,'cards',cards,
   'unread',exists(select from replies r where recipient=w and status='pending' and r.revision=me.revision and pair_ok(w,sender))
    or exists(select from rv_open o where owner_id=w and (seen is null or exists(select from rv_messages m
      where m.thread=o.thread and m.author<>w and m.seq>o.seen))));
 elsif action in ('draft','submit') then
  if me.revision is distinct from rev or draft.version is distinct from (p->>'version')::uuid then return '{"error":"changed"}'; end if;
  d:=p->'details';
  if exists(select from jsonb_array_elements_text(d->'images') f where f is not null and not exists
   (select from assets a where a.id=f::uuid and a.area='rv' and a.owner_id=w)) then return '{"error":"photo"}'; end if;
  if action='draft' then
   insert into drafts(owner_id,body) values(w,d) on conflict(owner_id) do update set body=excluded.body,version=gen_random_uuid()
    returning version into rev;
   return jsonb_build_object('version',rev);
  end if;
  if coalesce((me.details->>'low')::int,18)>18 or coalesce((me.details->>'high')::int,120)<120
   or coalesce(me.details->>'programme','')<>'' or coalesce(me.details->>'year','')<>'' or coalesce(me.details->>'goal','')<>'' then
   if p->>'broaden' is distinct from 'true' then return '{"error":"consent"}'; end if;
  end if;
  select array_agg(a.path order by i),array_agg(a.digest order by i),count(distinct a.digest)
    into myfiles,hashes,n from jsonb_array_elements_text(d->'images') with ordinality f(k,i)
    join assets a on a.id=k::uuid and a.owner_id=w and area='rv';
  if n<>3 or cardinality(myfiles)<>3 or p->'consent' is distinct from 'true'::jsonb or
    not coalesce((d->>'age')::int between 18 and 120,false) then return '{"error":"invalid"}'; end if;
  if p->'instant'='true' then
   if exists(select from sz.holds where uid=w) or (me.uid is not null and not me.active and not me.approved)
    or exists(select from ah_staff.reviews where applicant=w and expires>now()) or exists(select from cases where target=w and category='Profile' and resolved is null)
    then return '{"error":"denied"}'; end if;
   if not ah17.eligible(w) or coalesce(jsonb_array_length(d->'answers'),0)<>2 or
     nullif(d#>>'{answers,0,id}','') is null or nullif(d#>>'{answers,1,id}','') is null or
     d#>>'{answers,0,id}'=d#>>'{answers,1,id}' or nullif(btrim(d#>>'{answers,0,answer}'),'') is null or nullif(btrim(d#>>'{answers,1,answer}'),'') is null
     or coalesce(length(btrim(d->>'name')),0)<2 or coalesce(length(btrim(d->>'bio')),0)<1
     or coalesce(jsonb_array_length(d->'interests'),0)<2 or coalesce(jsonb_array_length(d->'seeking'),0)<1
     or (select count(distinct name) from storage.objects where bucket_id='ah-rendezvous' and name=any(myfiles))<>3 then return '{"error":"invalid"}';end if;
  end if;
  insert into rv_profiles(uid,details,photos,digests,active,approved) values(w,d-'images',myfiles,hashes,true,coalesce(p->'instant'='true',false))
   on conflict(uid) do update set details=excluded.details,photos=excluded.photos,digests=excluded.digests,
   active=true,approved=excluded.approved,revision=gen_random_uuid();
  delete from drafts where owner_id=w;
  update replies set status='removed' where recipient=w and status='pending';
  return '{"ok":true}';
 elsif action in ('pause','activate') then
  if me.uid is null or me.revision is distinct from rev or (action='activate' and
    (not me.approved or exists(select from sz.holds where uid=w) or p->'consent' is distinct from 'true'::jsonb)) then return '{"error":"changed"}'; end if;
  update rv_profiles set active=action='activate' where uid=w;
  return '{"ok":true}';
 elsif action='image' then
  n:=(p->>'slot')::int;
  if tid is not null then
   select * into room from rv_open where owner_id=w and thread=tid and revision=rev;
   return jsonb_build_object('path',room.photos[n]);
  elsif target_ref is not null then
   select * into other from deck(w) where ref=target_ref and revision=rev;
   return jsonb_build_object('path',other.photos[n]);
  else return jsonb_build_object('path',(select path from assets where id=(p->>'asset')::uuid and area='rv' and owner_id=w));end if;
 elsif action='inbox' then
  select coalesce(jsonb_agg(jsonb_build_object('ref',r.id,'target',r.target-'id'-'v'-'group','body',r.body) order by r.created desc),'[]') into inbox
    from (select * from replies where recipient=w and status='pending' and revision=me.revision and pair_ok(w,sender)
       order by created desc limit 60) r;
  select coalesce(jsonb_agg(jsonb_build_object('thread',o.thread,'name',o.details->'name','revision',o.revision,
   'fresh',o.seen is null and not t.via_reply,'last',m.body,'unread',m.author<>w and m.seq>coalesce(o.seen,0),
   'at',coalesce(m.sent,t.created_at),'viaReply',t.via_reply) order by coalesce(m.sent,t.created_at) desc),'[]')
   into result from rv_open o join rv_threads t on o.thread=t.id left join lateral
    (select * from rv_messages where thread=o.thread and seq>o.cleared order by seq desc limit 1)m on true where o.owner_id=w;
  return jsonb_build_object('matches',result,'replies',inbox);
 elsif action in ('acceptReply','removeReply','reportReply','blockReply') then
  select * into pending from replies where id=target_ref and recipient=w and status='pending' for update;
  if not found or pending.revision<>me.revision or not pair_ok(w,pending.sender) then return '{"error":"changed"}'; end if;
  if action in ('blockReply','reportReply') then
   insert into rv_actions(actor,target,kind,day_ist,reason) values(w,peer,case when action='blockReply' then 'block' else 'report' end,today,p->>'reason') on conflict do nothing;
  end if;
  update replies set status=case when action='acceptReply' then 'accepted' else 'removed' end where id=target_ref;
  if action='acceptReply' then
   insert into rv_threads(lo,hi,via_reply) values(least(w,peer),greatest(w,peer),true) on conflict do nothing returning id into tid;
   if tid is null then select thread into tid from rv_open where owner_id=w and rv_open.peer=pending.sender;
   else insert into rv_inbox(thread,owner_id) values(tid,w),(tid,peer);end if;
   if tid is null then return '{"error":"changed"}'; end if;
   insert into rv_messages(thread,author,body,quote,target_revision) values(tid,peer,pending.body,pending.target,me.revision);
   update replies set status='removed' where sender=w and recipient=peer and status='pending';
   return jsonb_build_object('thread',tid);
  end if;
  return '{"ok":true}';
 elsif tid is not null and action in ('chat','clear','send','seen','react','report','unmatch','block','flagMessage') then
  select * into room from rv_open where owner_id=w and thread=tid;
  if not found then return '{"error":"closed"}'; end if;
  if action='react' then
   if not exists(select from rv_messages where thread=tid and seq=(p->>'seq')::bigint and author<>w and seq>room.cleared) then return '{"error":"closed"}'; end if;
   if p->>'on'='true' then insert into reactions values((p->>'seq')::bigint,w) on conflict do nothing;
   else delete from reactions where message=(p->>'seq')::bigint and uid=w;end if;
   return '{"ok":true}';
  elsif action='flagMessage' then
   return public.ah_activity(w,'message',jsonb_build_object('id',tid,'seq',p->'seq','text',p->'reason'));
  elsif action='chat' then
   select coalesce(jsonb_agg(jsonb_build_object('seq',m.seq,'mine',m.author=w,'text',m.body,'at',m.sent,'quote',
    coalesce(m.quote,case when m.subject is not null and m.target_revision=case when m.author=w then room.revision else me.revision end
      then case when m.subject like 'prompt%' then (prompts(case when m.author=w then room.details else me.details end)->(right(m.subject,1)::int-1))||'{"kind":"prompt"}'
      else jsonb_build_object('kind','photo','ownSlot',right(m.subject,1)::int-1) end end),
    'heart',exists(select from reactions where message=m.seq)) order by m.seq),'[]') into result
   from (select * from rv_messages where thread=tid and seq>room.cleared and seq>coalesce((p->>'after')::bigint,0) and
    (p->>'before' is null or seq<(p->>'before')::bigint) order by seq desc limit 50)m;
   return jsonb_build_object('messages',result,
    'cleared',room.cleared,'hearts',coalesce((select jsonb_agg(r.message) from reactions r
     join rv_messages m on r.message=m.seq where m.thread=tid and m.seq>room.cleared
      and m.seq>=coalesce((p->>'oldest')::bigint,0)),'[]'),'profile',jsonb_build_object('name',room.details->'name','revision',room.revision,
    'answers',prompts(room.details),'bio',room.details->'bio','songs',room.details->'songs','interests',room.details->'interests',
    'intent',room.details->'intent')||rv_visible_info(room.details,room.programme),'viaReply',(select via_reply from rv_threads where id=tid));
  end if;
  result:=public.ah_rendezvous(w,action,p);
  return result;
 end if;
 if action not in ('like','pass','reply','block','report') then return '{"error":"invalid"}'; end if;
 select * into other from deck(w) where ref=target_ref and revision=rev;
 if not found then return '{"error":"changed"}'; end if;
 if action in ('like','reply') and (select count(*) from rv_actions where actor=w and kind='like' and day_ist=today)>=10
  then return '{"error":"limit"}'; end if;
 -- A reply uses a like credit. Its text never appears in the automatic mutual-like path.
 insert into rv_actions(actor,target,kind,day_ist,reason) values(w,peer,case when action='reply' then 'like' else action end,today,p->>'reason')
  on conflict(actor,target,kind) do update set day_ist=today,created_at=now() where excluded.kind='pass';
 if action='reply' then
  n:=(p->>'slot')::int;
  d:=case when p->>'kind'='photo' then jsonb_build_object('kind','photo','ownSlot',n-1)
    else (prompts(other.details)->(n-1))||'{"kind":"prompt"}' end;
  insert into replies(sender,recipient,revision,target,body) values(w,peer,rev,d,p->>'text');
 elsif action='like' and exists(select from rv_actions where actor=peer and target=w and kind='like')
   and not exists(select from replies where sender=peer and recipient=w) then
  insert into rv_threads(lo,hi) values(least(w,peer),greatest(w,peer)) returning id into tid;
  insert into rv_inbox(thread,owner_id) values(tid,w),(tid,peer);
  insert into rv_messages(thread,author,body,subject,target_revision)
   select tid,actor,note,subject,target_revision from rv_actions where actor=peer and target=w and kind='like' and note is not null;
 end if;
 return jsonb_build_object('ok',true,'thread',tid);
end $$;
create or replace function ah17.notify_listing() returns trigger language plpgsql security definer
 set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
begin
 if new.state='active' and not exists(select from sz.ready) then
  insert into hits(watch,item,rev) select id,new.id,new.rev from watches
   where enabled and eligible(uid) and visible(uid,new) and matches(new,criteria) on conflict do nothing;
 end if;
 if tg_op='UPDATE' and new.rev<>old.rev then
  update offers set status='superseded' where item=new.id and status='pending';
  if new.state<>'reserved' then update deals set status=case when new.state='sold' then 'sold' else 'cancelled' end
   where item=new.id and status='reserved';end if;
  update rooms set updated=clock_timestamp() where item=new.id;
 end if;
 return new;
end $$;

alter function public.ah_wall(uuid,text,jsonb) set schema sz;
revoke all on function sz.ah_wall(uuid,text,jsonb) from public,anon,authenticated,service_role;
create function public.ah_wall(who uuid,op text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock_shared(180072);
 if exists(select from sz.ready) then return '{"error":"denied"}'; end if;
 return sz.ah_wall(who,op,payload);
end $$;
revoke all on function public.ah_wall(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ah_wall(uuid,text,jsonb) to service_role;

alter function public.ah_scene(uuid,text,jsonb) set schema sz;
revoke all on function sz.ah_scene(uuid,text,jsonb) from public,anon,authenticated,service_role;
create function public.ah_scene(who uuid,op text,payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock_shared(180072);
 if exists(select from sz.ready) then return '{"error":"denied"}'; end if;
 return sz.ah_scene(who,op,payload);
end $$;
revoke all on function public.ah_scene(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ah_scene(uuid,text,jsonb) to service_role;
create function sz.in_plan(w uuid,k uuid) returns boolean language sql stable as $$
 select exists(select from scene_events e where e.id=k and not e.cancelled and sz.plan_ok(w,e) and ah17.eligible(w)
 and now()<coalesce(e.finish,e.starts+interval '2 hours')+interval '24 hours' and
 (e.host=w or exists(select from scene_responses r where r.uid=w and r.event=k and r.state='approved'))
 and not exists(select from scene_responses r where r.event=k and r.state='approved' and not sz.peer(w,r.uid) and ah17.eligible(r.uid) and sz.peer(e.host,r.uid)))
$$;
create function sz.used(e after_hours_private.scene_events) returns integer language sql stable as $$
 select e.starting + (select count(*) from scene_responses r where r.event=e.id and r.uid<>e.host and r.state='approved' and sz.peer(e.host,r.uid))::int
$$;
create function sz.held(e after_hours_private.scene_events) returns integer language sql stable as $$
 select count(*)::int from waiting r where r.event=e.id and r.until_at>now() and now()<e.starts and sz.peer(e.host,r.uid)
$$;
create function sz.promote(k uuid) returns void language plpgsql as $$
declare e scene_events; n int; person uuid;
begin
 select * into e from scene_events where id=k for update;
 delete from waiting where event=k and (until_at<=now() or e.starts<=now() or e.cancelled or not sz.peer(e.host,uid));
 if e.cancelled or e.closed or e.starts<=now() then return;end if;
 n:=coalesce(e.capacity,10000)-sz.used(e)-sz.held(e);
 for person in select uid from waiting where event=k and until_at is null order by joined limit greatest(0,n) loop
  update waiting set until_at=least(e.starts,now()+interval '10 min') where event=k and uid=person;
  insert into alerts(owner_id,actor,category,subject,label) values(person,e.host,'Scene',k,'offered a place');
 end loop;
end $$;
create function sz.plan(w uuid,e after_hours_private.scene_events,detail boolean) returns jsonb language plpgsql as $$
declare mgr boolean:=scene_manager(w,e); is_joined boolean:=sz.in_plan(w,e.id); res jsonb; finish_at timestamptz:=coalesce(e.finish,e.starts+interval '2 hours');
begin
 if not sz.plan_ok(w,e) then return null;end if;
 select jsonb_strip_nulls(jsonb_build_object(
 'id',e.id,'title',e.title,'name',coalesce(s.name,sz.label(e.id,e.host)),'society',s.id,'mine',mgr,'created',e.created,'area',coalesce(e.area,case when scene_details(w,e) then e.place else 'NSUT' end),
 'start',e.starts,'finish',finish_at,'entry',e.mode,'revision',e.revision,'closed',e.closed,'cancelled',e.cancelled,'notes',e.notes,
 'body',case when e.s18 or scene_details(w,e) then e.body end,'image',e.media is not null and (e.s18 or scene_details(w,e)),
 'total',e.capacity,'starting',e.starting,'used',sz.used(e),'held',sz.held(e),'joined',is_joined,
 'precise',case when is_joined then e.place end,'status',r.state,'waiting',a.uid is not null and now()<e.starts,'offer',case when a.until_at>now() then a.until_at end,
 'mode',(select mode from byline where uid=w and scope=e.id),'saved',marked(w,e.id,'save'),'reminder',marked(w,e.id,'remind'),
 'followed',marked(w,e.society,'society'),'feedback',case when marked(w,e.id,'happened') then 'Yes' when marked(w,e.id,'missed') then 'No' end,'soloReady',is_joined and (select count(*) from groups g where g.squad=(select squad from groups where uid=w and event=e.id) and in_plan(g.uid,e.id))>=3,'squad',is_joined and exists(select from groups where event=e.id and uid=w),
 'wall',(select id from wall_items i where i.plan=e.id and visible(w,i))))
 into res from (select 1) x left join scene_societies s on s.id=e.society
 left join scene_responses r on r.event=e.id and r.uid=w left join waiting a on a.event=e.id and a.uid=w;
 if detail and mgr then
 res:=res||jsonb_build_object('requests',coalesce((select jsonb_agg(jsonb_build_object('name',label(e.id,b.uid),'ref',b.ref))
 from scene_responses b where b.event=e.id and b.state='pending' and sz.peer(w,b.uid) and now()<e.starts and not e.cancelled),'[]'));
 end if;
 if detail and is_joined then
 res:=res||jsonb_build_object('roster',coalesce((select jsonb_agg(jsonb_build_object('name',label(e.id,b.uid),'ref',b.ref,'self',b.uid=w))
 from scene_responses b where b.event=e.id and b.state='approved' and sz.peer(w,b.uid) and sz.peer(e.host,b.uid)),'[]'),
 'messages',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',label(e.id,m.uid),'text',m.body,'mine',m.uid=w,'created',m.created,'solo',m.squad is not null) order by m.created)
 from (select * from scene_comments c where c.event=e.id and not c.removed and sz.peer(w,c.uid) and not marked(w,c.id,'hide') and
 (c.squad is null or exists(select from groups where uid=w and event=e.id and squad=c.squad) and (select count(*) from groups g where g.squad=c.squad and in_plan(g.uid,e.id))>=3) order by c.created desc limit 100)m),'[]'));
 end if;
 return res;
end $$;
create function sz.row_data(w uuid,i after_hours_private.wall_items) returns jsonb language plpgsql as $$
declare root_item wall_items; k uuid; a jsonb; v jsonb; total int; data jsonb; mode_name text;
begin
 if not visible(w,i) then return null; end if;
 select * into root_item from wall_items where id=coalesce(i.root,i.id);
 k:=coalesce(root_item.plan,root_item.id);
 mode_name:=label(k,i.author);
 if i.options is not null then
  select count(*) into total from wall_answers where item=i.id and ah17.eligible(voter);
  if total>=5 and (not i.game or i.deadline<=now()) then
   select counts into v from poll_batch where item=i.id and stamp>now()-interval '60 seconds' and stamp>=least(now()-interval '60 seconds',i.deadline);
   if v is null then
    select jsonb_agg((select count(*) from wall_answers b where b.item=i.id and b.choice=g and ah17.eligible(b.voter)) order by g) into v from generate_series(1,cardinality(i.options))g;
    insert into poll_batch values(i.id,v,total,now()) on conflict(item) do update set counts=excluded.counts,n=excluded.n,stamp=now();
   end if;
  end if;
  select jsonb_build_object('pick',choice,'prediction',prediction) into a from wall_answers where item=i.id and voter=w;
 end if;
 select jsonb_strip_nulls(jsonb_build_object(
  'id',i.id,'parent',i.parent,'root',i.root,'name',mode_name,'op',i.author=root_item.author,'mine',i.author=w,
  'named',left(mode_name,1)<>'@','mode',(select mode from byline where uid=w and scope=k),
  'topic',i.topic,'created',i.created,'edited',i.edited,'text',i.body,'image',coalesce(i.picture,i.attachment) is not null,
  'avatar',i.portrait and left(mode_name,1)<>'@' and (select show_photo from public.ah_profiles where user_id=i.author),
  'score',coalesce(sum(z.value),0),'vote',coalesce(max(z.value) filter(where z.voter=w),0),'answer',i.answer,'closed',i.closed,'pinned',i.pinned,'friendly',i.friendly,
  'saved',marked(w,i.id,'save'),'follow',marked(w,i.id,'follow'),'muted',marked(w,i.id,'mute'),'requests',i.requests,'game',i.game,
  'options',i.options,'deadline',i.deadline,'totals',v,'notify',marked(w,i.id,'result'),
  'plan',(select plan(w,e,false) from scene_events e where e.id=i.plan),
  'quote',(select jsonb_build_object('id',s.id,'name',label(s.id,s.author),'text',left(s.body,180)) from wall_items s where s.id=i.source_id and visible(w,s)),
  'replies',(select count(*) from wall_items y where y.root=i.id and visible(w,y)),
  'preview',case when i.topic is distinct from 'Confession' and i.root is null then (select jsonb_build_object('name',label(k,y.author),'text',left(y.body,120))
    from wall_items y where y.root=i.id and visible(w,y) order by (y.id=i.pinned) desc,y.created desc limit 1) end))
 into data from wall_votes z where z.item=i.id and sz.peer(w,z.voter);
 return data||coalesce(a,'{}');
end $$;
create function sz.feed(w uuid,p jsonb) returns jsonb language plpgsql as $$
declare
 area text:=p->>'area'; item uuid:=(p->>'id')::uuid; f text:=p->>'filter'; term text:=left(btrim(coalesce(p->>'q','')),80);
 cutoff timestamptz; result jsonb; meta jsonb; ev scene_events; cursor_id uuid:=(p->>'cursor')::uuid;
begin
 select jsonb_build_object('me',jsonb_build_object('name',display_name,'handle',handle(w),'canAttach',show_photo),'now',now(),
  'societies',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name)),'[]') from scene_societies s join scene_admins sa on sa.society=s.id where sa.uid=w and s.verified),
  'unread',exists(select from incoming(w) where not seen)) into meta from public.ah_profiles where user_id=w;
 if area='scene' then
  for ev in select e.* from scene_events e where (item is null or e.id=item) and plan_ok(w,e) and exists(select from waiting q where q.event=e.id and q.until_at<=now()) order by e.id limit 30 loop perform promote(ev.id);end loop;
  with eligible as materialized (select x.id,x.starts from scene_events x
    where plan_ok(w,x) and (item is null or x.id=item) and (item is not null or
    case when f='My plans' then scene_manager(w,x) or exists(select from scene_responses r where r.event=x.id and r.uid=w and r.answer='yes') or exists(select from waiting where event=x.id and uid=w) or marked(w,x.id,'save')
    else not x.cancelled and coalesce(x.finish,x.starts+interval '2 hours')>now()
     and (f='Upcoming' or x.starts<now()+interval '90 minutes') and (coalesce((p->>'gap')::int,0)=0 or x.finish<=now()+make_interval(mins=>(p->>'gap')::int-5)) end)
    and (term='' or strpos(lower(x.title||' '||coalesce(x.area,'')),lower(term))>0)),
  page as (select * from eligible where cursor_id is null or (starts,id)>(select starts,id from eligible where id=cursor_id) order by starts,id limit 20)
  select coalesce(jsonb_agg(plan(w,x,item is not null) order by x.starts,x.id),'[]') into result from page join scene_events x using(id);
 elsif item is not null then
  if not exists(select from wall_items i where i.id=item and i.root is null and visible(w,i)) then return '{"error":"unavailable"}';end if;
  select coalesce(jsonb_agg(row_data(w,i) order by i.root nulls first,(i.id=r.pinned) desc,i.created,i.id),'[]') into result from wall_items i join wall_items r on r.id=item
   where (i.id=item or i.root=item) and visible(w,i);
 else
  cutoff:=(case f when 'Today' then date_trunc('day',now() at time zone 'Asia/Kolkata') when 'This week' then date_trunc('week',now() at time zone 'Asia/Kolkata') when 'Best' then (now() at time zone 'Asia/Kolkata')-interval '7 days' else '-infinity'::timestamp end) at time zone 'Asia/Kolkata';
  with eligible as materialized (
   select i.id,i.created,coalesce((select sum(v.value) from wall_votes v where v.item=i.id and peer(w,v.voter)),0) score,
    (select count(distinct a.author) from wall_items a where a.root=i.id and a.author<>i.author and visible(w,a)) contributors
   from wall_items i where i.root is null and visible(w,i) and i.created>=cutoff
    and (f='Muted' or not marked(w,i.id,'mute')) and (nullif(p->>'topic','') is null or i.topic=p->>'topic')
    and (term='' or strpos(lower(i.body),lower(term))>0 or exists(select from wall_items z where z.root=i.id and visible(w,z) and strpos(lower(z.body),lower(term))>0))
    and case f when 'Polls' then i.options is not null when 'Saved' then marked(w,i.id,'save') when 'Muted' then marked(w,i.id,'mute')
    when 'Mine' then i.author=w or exists(select from wall_items z where z.root=i.id and z.author=w and visible(w,z))
    when 'Best' then i.recap and i.topic is distinct from 'Confession'
    when 'For you' then exists(select from preferences where uid=w and i.topic=any(topics)) or exists(select from scene_events e where e.id=i.plan and marked(w,e.society,'society'))
    when 'Following' then i.friendly and label(coalesce(i.plan,i.id),i.author) not like '@%' and exists(select from pairs b where b.kind='friend' and b.state='accepted' and (w,i.author) in ((b.starter,b.recipient),(b.recipient,b.starter)))
    else true end),
   sorted as (select *,case when f in ('Trending','Best') then (score+least(4,contributors)+case when contributors=0 then 1 else 0 end)/power(2+greatest(0,extract(epoch from now()-created)/3600),1.25)
    when f in ('Today','This week','All time') then score else 0 end priority from eligible),
   page as (select * from sorted where cursor_id is null or (priority,created,id)<(select priority,created,id from sorted where id=cursor_id) order by priority desc,created desc,id desc limit 20)
   select coalesce(jsonb_agg(row_data(w,i)||case when f='Best' and a.contributors>=5 then '{"highlight":true}'::jsonb else '{}'::jsonb end order by a.priority desc,a.created desc,a.id desc),'[]') into result from page a join wall_items i using(id);
 end if;
 if item is not null and jsonb_array_length(result)=0 then return '{"error":"unavailable"}';end if;
 return meta||jsonb_build_object('items',result);
end $$;

-- No backfill of aliases. A previous *named* contribution locks the contributor to that name.
create function sz.bind_mode(k uuid,w uuid,m text) returns void language plpgsql as $$
begin
 if not exists(select from byline where scope=k and uid=w) and (
 exists(select from wall_items i join wall_items a on a.id=coalesce(i.root,i.id) where i.author=w and coalesce(a.plan,a.id)=k)
 or exists(select from scene_events where id=k and host=w)
 or exists(select from scene_responses where event=k and uid=w)
 or exists(select from scene_comments where event=k and uid=w)) then
 perform identify(k,w,'name');
 end if;
 perform identify(k,w,m);
end $$;
create function sz.act(w uuid,o text,p jsonb) returns jsonb language plpgsql as $$
declare
 k uuid:=(p->>'id')::uuid; t uuid:=(p->>'token')::uuid; m text:=coalesce(p->>'mode','alias'); file_key text:=p->>'file';
 msg text:=btrim(p->>'text'); v int:=(p->>'value')::int; h text:=p->>'handle'; z text:=p->>'topic';
 flag text:=p->>'kind'; enabled boolean:=coalesce(p->'on'='true',false); ref_id uuid:=(p->>'ref')::uuid; target_id uuid;
 a wall_items; rootrow wall_items; e scene_events; r scene_responses; target_key uuid; new_id uuid:=gen_random_uuid();
 choices text[]; closes timestamptz:=(p->>'deadline')::timestamptz; g boolean:=coalesce(p->'game'='true',false);
 start_at timestamptz:=(p->>'start')::timestamptz; end_at timestamptz:=(p->>'finish')::timestamptz;
 cap int:=(p->>'total')::int; headcount int:=(p->>'starting')::int; society_id uuid:=(p->>'society')::uuid; occupied int;
 reason_text text:=btrim(p->>'reason'); loc text:=btrim(p->>'areaName'); public_name text:=btrim(p->>'title'); method text:=p->>'entry';
 cohort uuid; mode_key uuid; other uuid; ok jsonb:='{"ok":true}';
begin
 if m not in ('alias','name') then raise exception 'invalid'; end if;
 if o='rename' then
  if handle(w) is null and p->'accepted' is distinct from 'true'::jsonb then raise exception 'invalid';end if;
  if h is null or h in ('admin','support','nsut','shinzo','official','moderator') or h!~'^[a-z][a-z0-9_]{2,23}$' then raise exception 'invalid';end if;
  if handle(w)=h then return ok;end if;
  if exists(select from names where handle=h and uid is distinct from w) then raise exception 'taken';end if;
  update names set active=false where uid=w and active;
  insert into names(handle,uid,actor) values(h,w,coalesce((select actor from names where uid=w limit 1),gen_random_uuid()))
   on conflict(handle) do update set active=true where names.uid=w;
  if not found then raise exception 'taken';end if;
 elsif o='quiet' then
  insert into preferences(uid,quiet) values(w,enabled) on conflict(uid) do update set quiet=excluded.quiet;
 elsif o='topics' then
  insert into preferences(uid,topics) values(w,array(select left(x,40) from jsonb_array_elements_text(p->'topics')x limit 12))
  on conflict(uid) do update set topics=excluded.topics;
 elsif o='unblock' then
  delete from wall_blocks where actor=w and ticket=k;
 elsif o in ('create','change') then
  if o='change' then
   select * into e from scene_events where id=k and scene_manager(w,scene_events) and plan_ok(w,scene_events) for update;
   if not found or e.revision is distinct from (p->>'revision')::uuid or e.cancelled or e.starts<=clock_timestamp() then raise exception 'stale';end if;
   perform promote(k);
   if cap<headcount+used(e)-e.starting+held(e) then raise exception 'full';end if;
  end if;
  if start_at is null or end_at is null or start_at<=clock_timestamp() or start_at>now()+interval '2 years' or end_at<=start_at or end_at>start_at+interval '14 days'
   or headcount is null or headcount>10000 or cap<headcount or coalesce(length(loc),0) not between 1 and 70 or length(p->>'notes')>250 or length(p->>'category')>35 then raise exception 'invalid';end if;
  if o='create' then
   if society_id is not null and (m<>'name' or not exists(select from scene_societies s join scene_admins b on b.society=s.id where b.uid=w and s.id=society_id and s.verified)) then raise exception 'denied';end if;
   k:=new_id; perform identify(k,w,m);
   insert into scene_events(id,host,token,title,place,body,category,starts,finish,mode,capacity,starting,society,area,media,notes,s18)
   values(k,w,t,public_name,btrim(p->>'precise'),coalesce(msg,''),coalesce(p->>'category','Meetup'),start_at,end_at,method,cap,headcount,society_id,loc,file_key,p->>'notes',true);
   if method='invite' then
    insert into scene_invites(event,uid) select k,c.uid from scene_codes c where c.code=(p->>'code')::uuid and c.uid<>w and peer(w,c.uid);
    if not found then raise exception 'invalid';end if;
   elsif p->'link'='true' then
    insert into wall_items(author,token,body,topic,plan) values(w,t,public_name,'Events',k);
   end if;
  else
   update scene_events set title=public_name,place=btrim(p->>'precise'),body=coalesce(msg,''),starts=start_at,finish=end_at,
    area=loc,notes=p->>'notes',starting=headcount,capacity=cap,revision=gen_random_uuid() where id=k;
   update wall_items set body=public_name,edited=now() where plan=k;
   perform promote(k);
  end if;
 elsif p->>'area'='scene' then
  select * into e from scene_events where id=k and plan_ok(w,scene_events) for update;
  if not found then raise exception 'unavailable';end if;
  if o in ('join','wait','approve','deny','kick','leave','cancel','lock') then
   perform promote(k);
   if o in ('approve','deny','kick','cancel','lock') and not scene_manager(w,e) then raise exception 'denied';end if;
   if o in ('join','wait','approve') and (e.cancelled or e.closed or e.starts<=clock_timestamp() or e.revision is distinct from (p->>'revision')::uuid) then raise exception 'stale';end if;
   if o in ('cancel','lock') then
    update scene_events set cancelled=cancelled or o='cancel',closed=(o='cancel' or enabled),revision=gen_random_uuid() where id=k;
    if enabled or o='cancel' then delete from waiting where event=k;end if;
   elsif o in ('kick','deny','leave') then
    select * into r from scene_responses where event=k and (case when o='leave' then uid=w else ref=ref_id end);
    if o<>'leave' and (r.uid is null or r.uid=e.host or r.state<>case when o='kick' then 'approved' else 'pending' end) then raise exception 'stale';end if;
    target_id:=coalesce(r.uid,w);
    update scene_responses set answer=case when o='leave' then 'no' else 'yes' end,state=case when o='leave' then 'no' else 'declined' end where event=k and uid=target_id;
    delete from waiting where event=k and uid=target_id;
    delete from groups where event=k and uid=target_id;
    if o='kick' then insert into marks values(target_id,k,'removed') on conflict do nothing;end if;
    perform promote(k);
   else
    if o='approve' then
     select * into r from scene_responses where event=k and ref=ref_id and state='pending';
     if not found then raise exception 'stale';end if;
     target_id:=r.uid;
    else
     target_id:=w;
     if exists(select from scene_responses where event=k and uid=w and state in ('approved','pending')) then raise exception 'stale';end if;
    end if;
    if target_id=e.host or not plan_ok(target_id,e) or not peer(e.host,target_id) or marked(target_id,k,'removed')
     or exists(select from scene_responses b where b.event=k and b.state='approved' and peer(e.host,b.uid) and not peer(target_id,b.uid)) then raise exception 'denied'; end if;
    occupied:=used(e)+held(e)-case when exists(select from waiting where event=k and uid=target_id and until_at>clock_timestamp()) then 1 else 0 end;
    if o='wait' then
     if e.capacity is null or occupied<e.capacity then raise exception 'stale';end if;
     insert into waiting(event,uid) values(k,w) on conflict do nothing;
    else
     if occupied>=e.capacity then raise exception 'full';end if;
     if o='join' then perform bind_mode(k,w,m);end if;
     delete from waiting where event=k and uid=target_id;
     insert into scene_responses(event,uid,answer,state) values(k,target_id,'yes',case when e.mode='approval' and o='join' then 'pending' else 'approved' end)
     on conflict(event,uid) do update set answer='yes',state=excluded.state,ref=excluded.ref;
     if e.mode='approval' and o='join' then perform promote(k);end if;
    end if;
   end if;
  elsif o='chat' then
   if not in_plan(w,k) or clock_timestamp()>=coalesce(e.finish,e.starts+interval '2 hours') then raise exception 'denied';end if;
   if p->'solo'='true' then
    select squad into cohort from groups where event=k and uid=w;
    if cohort is null or (select count(*) from groups b where b.squad=cohort and in_plan(b.uid,k))<3 then raise exception 'denied';end if;
   end if;
   insert into scene_comments(event,uid,body,token,private_chat,squad) values(k,w,msg,t,true,cohort);
  elsif o='solo' then
   if not in_plan(w,k) or now()>=e.finish then raise exception 'denied';end if;
   if enabled then
    select squad into cohort from groups where event=k group by squad having count(*)<5 order by count(*) desc limit 1;
    insert into groups values(k,w,coalesce(cohort,gen_random_uuid())) on conflict do nothing;
   else delete from groups where uid=w and event=k;end if;
  elsif o='mark' and flag in ('save','remind','society','happened','missed','hide') then
   if flag='society' then k:=e.society;end if;
   if flag in ('happened','missed') then
    if not in_plan(w,e.id) or now()<coalesce(e.finish,e.starts+interval '2 hours') then raise exception 'denied';end if;
    delete from marks where uid=w and subject=k and kind in ('happened','missed');
   end if;
   if enabled then insert into marks values(w,k,flag) on conflict do nothing;
   else delete from marks where uid=w and subject=k and kind=flag;end if;
  elsif o in ('report','block') then
   if ref_id is null then target_id:=e.host;
   elsif in_plan(w,k) then
    select uid into target_id from scene_comments c where c.id=ref_id and c.event=k and not c.removed and (c.squad is null or exists(select from groups b where b.uid=w and b.event=k and b.squad=c.squad));
   end if;
   if target_id is null or target_id=w then raise exception 'invalid';end if;
   if o='report' then
    insert into scene_reports(event,actor,subject,reason) values(k,w,coalesce(ref_id,k),reason_text) on conflict do nothing;
    insert into marks values(w,coalesce(ref_id,k),'hide') on conflict do nothing;
   else insert into wall_blocks(actor,target) values(w,target_id) on conflict do nothing;end if;
  else raise exception 'invalid';end if;
 elsif o='post' then
  k:=new_id;
  if p?'options' then
   choices:=array(select btrim(x) from jsonb_array_elements_text(p->'options') x);
   if g then closes:=((now() at time zone 'Asia/Kolkata')::date+time '17:00') at time zone 'Asia/Kolkata';end if;
   if closes is null or closes<=now() or closes>now()+interval '30 days' or (select count(distinct lower(x)) from unnest(choices)x where length(x) between 1 and 80)<>cardinality(choices) then raise exception 'invalid';end if;
  elsif g then raise exception 'invalid';end if;
  if z is not null and z not in ('Ask NSUT','Confession','Hot take','Meme','Academics','Lost & Found','Campus life','Recommendations','Societies','Events') then raise exception 'invalid';end if;
  if ref_id is not null and not exists(select from wall_items i where i.id=ref_id and i.root is null and i.source_id is null and i.plan is null and visible(w,i) and i.topic is distinct from 'Confession') then raise exception 'unavailable';end if;
  perform identify(k,w,m);
  insert into wall_items(id,author,token,body,topic,picture,portrait,options,deadline,source_id,requests,friendly,recap,game)
  values(k,w,t,msg,z,file_key,m='name' and coalesce(p->'portrait'='true',false),choices,closes,ref_id,
   z is distinct from 'Confession' and coalesce(p->'requests'='true',false),
   z is distinct from 'Confession' and m='name' and coalesce(p->'friendly'='true',false),
   z is distinct from 'Confession' and coalesce(p->'recap'='true',false),g);
 else
  select * into a from wall_items where id=k and visible(w,wall_items) for update;
  if not found then raise exception 'unavailable'; end if;
  select * into rootrow from wall_items where id=coalesce(a.root,a.id) for update;
  mode_key:=coalesce(rootrow.plan,rootrow.id);
  if o in ('pin','update','close','delete','edit') and a.author<>w then raise exception 'denied';end if;
  if o='reply' then
   if rootrow.closed or rootrow.deleted or rootrow.removed then raise exception 'closed';end if;
   perform bind_mode(mode_key,w,m);
   insert into wall_items(author,token,body,root,parent,portrait,attachment) values(w,t,msg,rootrow.id,a.id,m='name' and coalesce(p->'portrait'='true',false),file_key);
  elsif o='vote' then
   if v=0 then delete from wall_votes where voter=w and item=k;
   else insert into wall_votes(item,voter,value) values(k,w,v) on conflict(item,voter) do update set value=excluded.value;end if;
  elsif o='poll' then
   if a.game and not (p->'flags' ? 'predict') then raise exception 'denied';end if;
   if a.options is null or a.deadline<=clock_timestamp() or v not between 0 and cardinality(a.options) then raise exception 'closed';end if;
   if v=0 then delete from wall_answers where voter=w and item=k;
   else
    if a.game and coalesce((p->>'prediction')::int,0) not between 1 and cardinality(a.options) then raise exception 'invalid';end if;
    insert into wall_answers(item,voter,choice,prediction) values(k,w,v,case when a.game then (p->>'prediction')::smallint end)
    on conflict(item,voter) do update set choice=excluded.choice,prediction=excluded.prediction;
   end if;
  elsif o='mark' and flag in ('follow','result','mute','save','hide') then
   if enabled then insert into marks values(w,k,flag) on conflict do nothing;
   else delete from marks where subject=k and uid=w and kind=flag;end if;
  elsif o='delete' then update wall_items set deleted=true where id=k;
  elsif o='edit' and a.plan is null and a.options is null then
   if a.edited is distinct from (p->>'edited')::timestamptz then raise exception 'stale';end if;
   update wall_items set body=msg,edited=clock_timestamp() where id=k;
  elsif o='close' then update wall_items set closed=enabled where id=k;
  elsif o='pin' and (ref_id is null or exists(select from wall_items i where i.id=ref_id and i.root=k and visible(w,i))) then update wall_items set pinned=ref_id where id=k;
  elsif o='update' and a.answer is null and length(msg) between 1 and 280 then
   update wall_items set answer=msg where id=k;
   insert into alerts(owner_id,actor,category,subject,label) select uid,w,'Wall',k,'published an update' from marks where subject=k and kind='follow' and uid<>w and visible(uid,a) and not marked(uid,k,'mute');
  elsif o='report' and a.author<>w then
   insert into wall_reports(actor,item,kind,reason) values(w,k,'content',reason_text) on conflict do nothing;
   insert into marks values(w,k,'hide') on conflict do nothing;
  elsif o='block' then insert into wall_blocks(actor,target) values(w,a.author) on conflict do nothing;
  else raise exception 'invalid';end if;
 end if;
 return ok||jsonb_build_object('id',k);
end $$;

create function sz.pair_ok(w uuid,b sz.pairs) returns boolean language sql stable as $$
 select w in(b.starter,b.recipient) and peer(b.starter,b.recipient) and peer(b.recipient,b.starter)
 and exists(select from wall_items i where i.id=b.origin and visible(b.starter,i) and visible(b.recipient,i) and i.topic is distinct from 'Confession')
$$;
create function sz.extra(w uuid,o text,p jsonb) returns jsonb language plpgsql as $$
declare
 k uuid:=(p->>'id')::uuid; ref_id uuid:=(p->>'ref')::uuid; a wall_items; e scene_events; b pairs; target_id uuid; typ text:=p->>'kind'; msg text:=btrim(p->>'text');
 item forms; q jsonb; ans jsonb:=p->'answers'; j int:=0; cnt int; data jsonb:='[]'; val jsonb; origin_key uuid; context_id uuid;
begin
 if o='request' then
  select * into a from wall_items where id=k and visible(w,wall_items) and topic is distinct from 'Confession' and author<>w and root is null and plan is null;
  if not found or not (typ='chat' and a.requests or typ='friend' and a.friendly and p->>'mode'='name') or typ is null then raise exception 'denied';end if;
  perform bind_mode(coalesce(a.plan,a.id),w,p->>'mode');
  if typ='friend' and exists(select from pairs where kind=typ and (w,a.author) in ((starter,recipient),(recipient,starter))) then raise exception 'stale';end if;
  insert into pairs(origin,starter,recipient,kind) values(k,w,a.author,typ);
 elsif o in ('respond','send','flagMessage','blockPair') then
  select * into b from pairs where id=k and pair_ok(w,pairs) and state in ('pending','accepted') for update;
  if not found then raise exception 'unavailable';end if;
  target_id:=case when w=b.starter then b.recipient else b.starter end;
  if o='respond' and typ='accepted' and not (p->'flags' ? (case when b.kind='chat' then 'requests' else 'social' end)) then raise exception 'denied';end if;
  if o='respond' and (b.recipient=w and b.state='pending' or b.state='accepted' and typ='declined') and typ in ('accepted','declined') then update pairs set state=typ where id=k;
  elsif o='blockPair' then insert into wall_blocks(actor,target) values(w,target_id) on conflict do nothing;
  elsif o='flagMessage' then
   if ref_id is not null and not exists(select from extra_messages where room=k and id=ref_id and author=target_id) then raise exception 'denied';end if;
   insert into cases(reporter,target,category,subject,reason) values(w,target_id,'Campus message',coalesce(ref_id,k),'Unwanted contact');
   update pairs set state='declined' where id=k;
  elsif o='send' and b.state='accepted' and b.kind='chat' then insert into extra_messages(room,author,body) values(k,w,msg);
  else raise exception 'denied';end if;
 elsif o='inbox' then
  select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'origin',d.origin,'type',d.kind,'sent',d.starter=w,'state',d.state,
   'name',label(d.origin,case when d.starter=w then d.recipient else d.starter end),
   'messages',case when d.id=k and d.state='accepted' and d.kind='chat' then
    (select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'mine',l.author=w,'text',l.body) order by created),'[]') from
     (select * from extra_messages where room=d.id and not removed order by created desc limit 60) l) end)),'[]') into data
    from pairs d where pair_ok(w,d) and d.state in ('pending','accepted') and (d.id=k or k is null)
    and p->'flags' ? (case when d.kind='chat' then 'requests' else 'social' end);
  return jsonb_build_object('items',data);
 elsif o='dismiss' then insert into marks values(w,k,'dismiss') on conflict do nothing;
 else
  select * into e from scene_events where id=k and plan_ok(w,scene_events) and not cancelled;
  if not found or not (in_plan(w,k) or scene_manager(w,e)) then raise exception 'denied';end if;
  if o='publishRecap' and e.host=w and now()>=e.finish then
   insert into wall_items(author,token,body,topic) values(w,(p->>'token')::uuid,msg,'Events') returning id into context_id;
   perform identify(context_id,w,coalesce(p->>'mode','alias'));
  elsif o='makeForm' and scene_manager(w,e) and (typ='live' or typ='survey' and e.society is not null) then
   if coalesce(jsonb_array_length(p->'questions'),0) not between 1 and 5 or now()>=e.finish then raise exception 'invalid';end if;
   for q in select value from jsonb_array_elements(p->'questions') loop
    if coalesce(length(btrim(q->>'title')),0) not between 1 and 120 or coalesce(q->>'type','') not in ('choice','text','scale')
     or q->>'type'='choice' and (coalesce(jsonb_array_length(q->'options'),0) not between 2 and 5 or exists(select from jsonb_array_elements_text(q->'options')x where length(btrim(x)) not between 1 and 50))
     or q?'after' and (j=0 or p->'questions'->(j-1)->>'type'<>'choice' or not ((p->'questions'->(j-1)->'options') ? (q->>'after'))) then raise exception 'invalid';end if;
    j:=j+1;
   end loop;
   insert into forms(event,kind,questions,ends) values(k,typ,p->'questions',e.finish);
  elsif o in ('forms','submitForm') then
   for item in select * from forms where event=k and (o='forms' or id=ref_id) and p->'flags' ? (case when kind='live' then 'live' else 'surveys' end) loop
    j:=0;val:='[]';
    if o='submitForm' then
     if not in_plan(w,k) or now()>=item.ends or item.kind='live' and now()<e.starts or jsonb_array_length(ans) is distinct from jsonb_array_length(item.questions) then raise exception 'closed';end if;
     for q in select value from jsonb_array_elements(item.questions) loop
      if q?'after' and ans->>(j-1) is distinct from q->>'after' then
       if ans->j<>'null' then raise exception 'invalid';end if;
      elsif jsonb_typeof(ans->j)<>'string' or length(btrim(ans->>j)) not between 1 and 250 or q->>'type'='choice' and not ((q->'options') ? (ans->>j)) or q->>'type'='scale' and (ans->>j)!~'^[1-5]$' then raise exception 'invalid';end if;
      j:=j+1;
     end loop;
     insert into responses values(item.id,w,ans);
     return '{"ok":true}';
    end if;
    for q in select value from jsonb_array_elements(item.questions) loop
     select count(*) into cnt from responses where form=item.id and answers->>j is not null and ah17.eligible(uid);
     val:=val||jsonb_build_array(case when cnt>=5 and q->>'type'<>'text' and (item.kind='live' or now()>=item.ends)
      then (select jsonb_object_agg(key,n) from (select answers->>j key,count(*) n from responses where form=item.id and answers->>j is not null and ah17.eligible(uid) group by 1) numbers) end);
     j:=j+1;
    end loop;
    data:=data||jsonb_build_object('id',item.id,'kind',item.kind,'questions',item.questions,'totals',val,'done',exists(select from responses where form=item.id and uid=w));
   end loop;
   if o='submitForm' then raise exception 'unavailable';end if;
   return jsonb_build_object('items',data);
  else raise exception 'denied';end if;
 end if;
 return '{"ok":true}';
end $$;

create function sz.reminders(w uuid) returns void language plpgsql as $$
declare r record;
begin
 for r in select * from marks where uid=w and kind in ('remind','result') for update loop
  if r.kind='remind' and exists(select from scene_events where id=r.subject and starts<=now()+interval '30 minutes') then
   insert into alerts(owner_id,actor,category,subject,label) select w,host,'Scene',id,'starts soon' from scene_events e where id=r.subject and not cancelled and starts>now() and plan_ok(w,e);
  elsif r.kind='result' and exists(select from wall_items where id=r.subject and deadline<=now()) then
   insert into alerts(owner_id,actor,category,subject,label) select w,author,'Wall',id,'posted results' from wall_items i where id=r.subject and visible(w,i);
  else continue;end if;
  delete from marks where uid=w and subject=r.subject and kind=r.kind;
 end loop;
end $$;
create function public.shinzo(who uuid,op text,payload jsonb) returns jsonb language plpgsql security definer
set search_path=pg_catalog,sz,after_hours_private,pg_temp as $$
declare
 t uuid:=(payload->>'token')::uuid; k uuid:=(payload->>'id')::uuid; d bytea:=sha256(convert_to((payload-'file'-'flags')::text,'UTF8'));
 rec receipts; result jsonb; object_key text; allowed_ops text[]; code_value uuid;
begin
 perform pg_advisory_xact_lock_shared(180072);
 if who is null or not ah17.eligible(who) or not exists(select from sz.ready) then return '{"error":"denied"}';end if;
 if op='profile' then
  insert into scene_codes(uid) values(who) on conflict do nothing;
  return jsonb_build_object('handle',handle(who),'admin',ah_staff.authorised(who),'invite',(select code from scene_codes where uid=who),
    'quiet',coalesce((select quiet from preferences where uid=who),false),'topics',coalesce((select topics from preferences where uid=who),'{}'),
    'blocked',(select coalesce(jsonb_agg(ticket),'[]') from wall_blocks where actor=who));
 elsif op='feed' then
  perform reminders(who);
  result:=feed(who,payload);
  if payload->'flags' ? 'notices' then result:=result||jsonb_build_object('notice',(select jsonb_build_object('id',n.id,'text',n.copy,'name',s.name,'expires',n.expires) from notices n join scene_societies s on n.society=s.id where s.verified and n.approved and n.expires>now() and not marked(who,n.id,'dismiss') order by expires limit 1));end if;
  return result;
 elsif op in ('inbox','forms') then return extra(who,op,payload);
 elsif op='media' then
  if payload->>'area'='scene' then
   select e.media into object_key from scene_events e where e.id=k and plan_ok(who,e) and not e.cancelled and (e.s18 or scene_details(who,e));
  else
   select case when payload->>'kind'='avatar' then case when i.portrait and exists(select from public.ah_profiles where user_id=i.author and show_photo) then i.author::text||'/portrait.webp' end
      else coalesce(i.picture,i.attachment) end into object_key from wall_items i where i.id=k and visible(who,i);
  end if;
  return jsonb_build_object('path',object_key);
 end if;
 if op not in ('rename','unblock','report','block','flagMessage','blockPair','quiet','leave','delete','cancel') and handle(who) is null then return '{"error":"choose_handle"}';end if;
 if t is null then return '{"error":"invalid"}';end if;
 perform pg_advisory_xact_lock(hashtextextended(who::text,18));
 select * into rec from receipts where uid=who and token=t;
 if found then
  if rec.op<>op or rec.digest<>d then return '{"error":"stale"}';end if;
  return rec.result||'{"duplicate":true}';
 end if;
 if (select count(*) from receipts where uid=who and stamp>now()-interval '1 minute')>=80 or
  op in ('post','create','request','reply') and (select count(*) from receipts r where uid=who and r.op=shinzo.op and stamp>now()-interval '1 minute')>=10 then return '{"error":"slow"}';end if;
 if op in ('makeForm','submitForm','publishRecap','dismiss','request','respond','send','blockPair','flagMessage') then result:=extra(who,op,payload);
 else result:=act(who,op,payload);end if;
 insert into receipts values(who,t,op,d,result,now());
 return result;
exception when unique_violation then return '{"error":"taken"}';
 when raise_exception then return jsonb_build_object('error',case when sqlerrm in ('denied','invalid','closed','locked','choose_handle','stale','unavailable','taken','full') then sqlerrm else 'invalid' end);
 when data_exception or integrity_constraint_violation then return '{"error":"invalid"}';
end $$;
revoke all on function public.shinzo(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.shinzo(uuid,text,jsonb) to service_role;

do $$declare r record;begin
 for r in select oid::regprocedure as sig from pg_proc where pronamespace='sz'::regnamespace and proname not in ('ah_wall','ah_scene') loop execute format('alter function %s set search_path=pg_catalog,sz,after_hours_private,pg_temp',r.sig);end loop;
 for r in select tablename from pg_catalog.pg_tables where schemaname='sz' loop
 execute format('alter table sz.%I enable row level security',r.tablename); end loop;
end $$;
revoke all on all tables in schema sz from public,anon,authenticated,service_role;
revoke all on all functions in schema sz from public,anon,authenticated,service_role;
commit;
