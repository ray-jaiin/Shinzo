-- NSUT closed pilot. Run after 20261224114700, as the existing migration owner.
begin;
create schema ah17;
revoke all on schema ah17 from public,anon,authenticated,service_role;
set local search_path=pg_catalog,ah17,after_hours_private,pg_temp;

create table ah17.intents(
 actor uuid references public.ah_profiles on delete cascade, operation text, token uuid,
 fingerprint text not null, outcome jsonb, stamp timestamptz default clock_timestamp(),
 primary key(actor,operation,token));
create index intent_rate on ah17.intents(actor,stamp desc);
create table ah17.assets(
 id uuid primary key, owner_id uuid not null references public.ah_profiles on delete cascade,
 area text not null check(area in ('rv','market')), digest text not null,
 path text unique not null, thumb text not null, created timestamptz default now(),
 unique(owner_id,area,digest));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('ah-market','ah-market',false,2097152,array['image/webp']);
create policy market_private on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id<>'ah-market') with check(bucket_id<>'ah-market');

create table ah17.drafts(
 owner_id uuid primary key references public.ah_profiles on delete cascade,
 version uuid not null default gen_random_uuid(), body jsonb not null);
create table ah17.replies(
 id uuid primary key default gen_random_uuid(), sender uuid not null references rv_profiles on delete cascade,
 recipient uuid not null references rv_profiles on delete cascade, revision uuid not null,
 target jsonb not null, body text not null check(length(btrim(body)) between 1 and 240),
 status text not null default 'pending' check(status in ('pending','removed','accepted')),
 created timestamptz not null default clock_timestamp(),unique(sender,recipient),check(sender<>recipient));
create index pending_replies on ah17.replies(recipient,created desc) where status='pending';
create table ah17.reactions(
 message bigint references rv_messages on delete cascade, uid uuid references rv_profiles on delete cascade,
 primary key(message,uid));
alter table after_hours_private.rv_messages add column quote jsonb;
alter table after_hours_private.rv_threads add column via_reply boolean not null default false;

-- Older clients may still run on rollback. A reply credit alone must
-- never make their original matching function reveal a private sender.
create function ah17.guard_reply() returns trigger language plpgsql security definer
 set search_path=pg_catalog,ah17,pg_temp as $$
begin
 if not new.via_reply and exists(select 1 from replies where
  (sender,recipient) in ((new.lo,new.hi),(new.hi,new.lo))) then return null; end if;
 return new;
end $$;
create trigger preserve_reply_consent before insert on after_hours_private.rv_threads
 for each row execute function ah17.guard_reply();

-- Keep the previous actor locks and approved/restricted views. Adopt current photos without rewriting bucket objects.
insert into ah17.assets(id,owner_id,area,digest,path,thumb)
 select gen_random_uuid(),uid,'rv',coalesce(digests[i],photos[i]),photos[i],photos[i]
 from rv_profiles cross join generate_series(1,3) i where photos[i] is not null on conflict do nothing;
create function ah17.pair_ok(a uuid,b uuid) returns boolean language sql stable
 set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
 select exists(select from rv_live x join rv_live y on y.uid=b where x.uid=a and a<>b
  and not exists(select from rv_threads t where t.lo=least(a,b) and t.hi=greatest(a,b) and t.ended)
  and not scene_blocked(a,b) and (x.details->>'age')::int>=18 and (y.details->>'age')::int>=18
  and rv_accepts(x.details,y.details,y.programme,y.graduation_year)
  and rv_accepts(y.details,x.details,x.programme,x.graduation_year))
$$;
create function ah17.prompts(d jsonb) returns jsonb language sql immutable set search_path='' as $$
 select coalesce(d->'answers',jsonb_build_array(
 jsonb_build_object('v',1,'id',d->'prompt','text',d->'prompt','emoji','💬','answer',d->'answer'),
 jsonb_build_object('v',1,'id',d->'prompt2','text',d->'prompt2','emoji','💬','answer',d->'answer2')))
$$;
create function ah17.deck(w uuid) returns setof after_hours_private.rv_live language sql stable
 set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
 select d.* from rv_live d join rv_live m on m.uid=w where d.uid<>w and (d.details->>'age')::int>=18
 and (m.details->>'age')::int>=18 and not scene_blocked(w,d.uid)
 and rv_accepts(m.details,d.details,d.programme,d.graduation_year)
 and rv_accepts(d.details,m.details,m.programme,m.graduation_year)
 and not exists(select from rv_actions a where a.actor=w and a.target=d.uid and
   (a.kind<>'pass' or a.day_ist=(now() at time zone 'Asia/Kolkata')::date))
 and not exists(select from rv_threads t where t.lo=least(w,d.uid) and t.hi=greatest(w,d.uid))
 order by case when m.details->>'shared'='true' then
  (select count(*) from jsonb_array_elements_text(m.details->'interests') i where (d.details->'interests') ? i) end desc,d.ref limit 2
$$;

-- Legacy private RPC remains the authority for existing authorised threads and reports.
create function ah17.dating(w uuid, action text, p jsonb) returns jsonb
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
  insert into rv_profiles(uid,details,photos,digests,active,approved) values(w,d-'images',myfiles,hashes,true,false)
   on conflict(uid) do update set details=excluded.details,photos=excluded.photos,digests=excluded.digests,
   active=true,approved=false,revision=gen_random_uuid();
  delete from drafts where owner_id=w;
  update replies set status='removed' where recipient=w and status='pending';
  return '{"ok":true}';
 elsif action in ('pause','activate') then
  if me.uid is null or me.revision is distinct from rev or (action='activate' and
    (not me.approved or p->'consent' is distinct from 'true'::jsonb)) then return '{"error":"changed"}'; end if;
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
-- One campus, derived from the exact approved domain. No public contact or pickup fields.
create table ah17.listings(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.ah_profiles on delete cascade,
 campus text not null default 'nsut' check(campus='nsut'), rev integer not null default 1,
 state text not null check(state in ('draft','active','review','reserved','hold','paused','removed','withdrawn','sold','expired')),
 body jsonb not null, ask bigint check(ask between 1 and 1000000000),
 category text generated always as (body->>'category') stored,
 published timestamptz default clock_timestamp(),expires timestamptz, reason text,
 round int not null default 0,
 check(state in ('draft','withdrawn') or (ask is not null and body->>'title'<>'')),
 check(state='draft' or category<>'Tickets' or not(body ? 'condition')));
create index lifecycle_due on ah17.listings(expires,id) where state='reserved' or (state='active' and expires is not null);
create index browse_new on ah17.listings(state,published desc,id desc);
create index browse_price on ah17.listings(state,ask,id);
create index browse_category on ah17.listings(state,category,published desc,id desc);
create index inventory on ah17.listings(owner_id,state,published desc);
create table ah17.ticket_rules(
 issuer text, event text, event_day date, city text, transfer text, entry text,
 allowed boolean not null default false, ceiling_each bigint not null check(ceiling_each>0),
 cutoff timestamptz, primary key(issuer,event,event_day,city,transfer,entry));
create table ah17.saved(uid uuid references public.ah_profiles on delete cascade,item uuid references listings on delete cascade,
 primary key(uid,item));
create table ah17.watches(id uuid primary key default gen_random_uuid(),uid uuid not null references public.ah_profiles on delete cascade,
 criteria jsonb not null,enabled boolean default true,unique(uid,criteria));
create table ah17.hits(watch uuid references watches on delete cascade,item uuid references listings on delete cascade,
 rev int,stamp timestamptz default clock_timestamp(),primary key(watch,item,rev));
create table ah17.market_blocks(actor uuid references public.ah_profiles on delete cascade,target uuid references public.ah_profiles on delete cascade,
 primary key(actor,target),check(actor<>target));
create table ah17.rooms(
 id uuid primary key default gen_random_uuid(),item uuid not null references listings on delete cascade,
 buyer uuid not null references public.ah_profiles on delete cascade, buyer_name text,seller_name text,
 bseen bigint default 0,sseen bigint default 0,updated timestamptz default clock_timestamp(),unique(item,buyer),unique(item,id));
create index buying on ah17.rooms(buyer,updated desc);
create index selling on ah17.rooms(item,updated desc);
create table ah17.messages(
 seq bigint generated always as identity primary key,room uuid not null references rooms on delete cascade,
 author uuid references public.ah_profiles on delete cascade,body text not null check(length(body) between 1 and 1000),
 price bigint check(price between 1 and 1000000000),stamp timestamptz default clock_timestamp());
create index market_history on ah17.messages(room,seq desc);
create table ah17.offers(
 id uuid primary key default gen_random_uuid(),item uuid not null,room uuid not null,
 author uuid not null references public.ah_profiles on delete cascade,price bigint not null check(price between 1 and 1000000000),
 rev int not null,status text not null check(status in ('pending','accepted','withdrawn','declined','superseded')),
 foreign key(item,room) references rooms(item,id) on delete cascade);
create unique index one_bid on ah17.offers(room) where status='pending';
create index competing on ah17.offers(item,status);
create table ah17.deals(
 offer uuid primary key references offers on delete cascade,item uuid not null,room uuid not null,
 price bigint not null check(price>0),status text not null check(status in ('reserved','cancelled','sold')),
 foreign key(item,room) references rooms(item,id) on delete cascade);
create unique index one_winner on ah17.deals(item) where status='reserved';
create table ah17.reports(
 id uuid primary key default gen_random_uuid(),item uuid references listings on delete cascade,
 reporter uuid references public.ah_profiles on delete cascade,subject uuid references public.ah_profiles on delete cascade,
 evidence text,reason text not null,round int not null,stamp timestamptz default clock_timestamp());
create index report_round on ah17.reports(item,round);
create table ah17.ballots(item uuid references listings on delete cascade,round int,voter uuid references public.ah_profiles on delete cascade,
 keep boolean not null,reason text not null, primary key(item,round,voter));

create function ah17.eligible(u uuid) returns boolean language sql stable
 set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
 select scene_member(u) and exists(select from auth.users where id=u and lower(split_part(email,'@',2))='nsut.ac.in')
$$;
create function ah17.available(a uuid,b uuid) returns boolean language sql stable
 set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
 select eligible(b) and not scene_blocked(a,b) and not exists(select from market_blocks
  where (actor=a and target=b) or (actor=b and target=a))
$$;
create function ah17.alias(a uuid,b uuid) returns text language sql immutable set search_path='' as $$
 select (array['Blue','Mint','Silver','Gold','Red','Violet','Green','Indigo','Amber','Sunny','Misty','Pink'])[1+get_byte(sha256(uuid_send(a)||uuid_send(b)),0)%12]
 ||' '||(array['Kite','Fox','Hill','Leaf','Star','Sky','Bird','Pine','Lake','Peak','Moon','Wave'])[1+get_byte(sha256(uuid_send(a)||uuid_send(b)),1)%12]
$$;
create function ah17.redact(body text) returns text language sql immutable set search_path='' as $$
 select left(regexp_replace(body,'(https?://|www\.|\S+@|upi:|\+?[0-9][0-9 ()-]{6})\S*','[hidden]','gi'),600)
$$;
create function ah17.rule(d jsonb) returns ah17.ticket_rules language sql stable set search_path='' as $$
 select r from ah17.ticket_rules r where r.issuer=d->>'issuer' and r.event=d->>'title' and r.event_day=(d->>'date')::date
  and r.city=d->>'city' and r.transfer=d->>'transfer' and r.entry=d->>'entry'
$$;
create function ah17.valid(l ah17.listings) returns boolean language sql stable set search_path='' as $$
 select case when l.category='Tickets' then coalesce(l.expires>now() and r.allowed and (r.cutoff is null or r.cutoff>now())
   and (l.body->>'askEach')::bigint<=least(r.ceiling_each,(l.body->>'faceEach')::bigint),false)
  else true end from (select (ah17.rule(l.body)).*) r
$$;
create function ah17.visible(w uuid,l ah17.listings) returns boolean language sql stable
 set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
 select l.state='active' and l.owner_id<>w and valid(l) and available(w,l.owner_id)
$$;
create function ah17.matches(l ah17.listings,q jsonb) returns boolean language sql immutable set search_path='' as $$
 select (coalesce(q->>'category','')='' or l.category=q->>'category') and
  (coalesce(q->>'condition','')='' or l.body->>'condition'=q->>'condition')
  and (q->>'offers' is distinct from 'true' or l.body->>'negotiable'='true')
  and l.ask between coalesce((q->>'min')::bigint,0) and coalesce((q->>'max')::bigint,1000000000)
  and strpos(lower(concat_ws(' ',l.category,l.body->>'title',l.body->>'brand',l.body->>'city',l.body->>'issuer',l.body->>'entry')),
    lower(coalesce(q->>'q','')))>0
$$;
create function ah17.card(w uuid,l ah17.listings,full_data boolean default false) returns jsonb language sql stable
 set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
 select (case when full_data then l.body else l.body-'description'-'confirmed'-'transfer'-'issuer'-'images' end)||
 jsonb_build_object('ref',l.id,'rev',l.rev,'state',case when l.expires<=now() and l.state not in ('sold','draft') then 'expired' when l.state in ('reserved','active') and l.category='Tickets' and not valid(l) then 'expired' else l.state end,
 'published',l.published,'ask',l.ask,'mine',l.owner_id=w,'alias',ah17.alias(l.owner_id,l.id),
 'saved',exists(select from saved where uid=w and item=l.id),'count',jsonb_array_length(l.body->'images'),
 'reason',case when l.owner_id=w then l.reason end)
$$;
create function ah17.notify_listing() returns trigger language plpgsql security definer
 set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
begin
 if new.state='active' then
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
create trigger listing_change after insert or update on ah17.listings for each row execute function ah17.notify_listing();
create function ah17.say(room_id uuid,who uuid,txt text,amount bigint default null) returns void language sql
 set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
 insert into messages(room,author,body,price) values(room_id,who,txt,amount);
 update rooms set updated=clock_timestamp() where id=room_id
$$;

create function ah17.market(w uuid,action text,p jsonb) returns jsonb language plpgsql
 set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
declare
 lid uuid:=(p->>'ref')::uuid; tid uuid:=(p->>'thread')::uuid; oid uuid:=(p->>'offer')::uuid;
 version_no int:=(p->>'rev')::int; dest uuid; seller boolean; val bigint:=(p->>'price')::bigint;
 l listings%rowtype; t rooms%rowtype; bid offers%rowtype; deal deals%rowtype; policy ticket_rules%rowtype;
 d jsonb:=p->'details'; q jsonb:=coalesce(p->'filters','{}'); results jsonb; signals jsonb; filters jsonb;
 state_to text; why text; deadline timestamptz; amount bigint; c int; note text:=p->>'text'; evidence_text text;
 myname text; considered boolean; cursor_id uuid:=(p->>'cursor')::uuid; cursor_price bigint; cursor_time timestamptz;
begin
 -- Reconcile unavailable participants or expired inventory under the same listing lock as edits.
 if action not in ('image','chat') then
  update listings x set state=case when x.expires<=now() then 'expired' else 'hold' end,rev=x.rev+1
   where (x.state='reserved' or (x.expires is not null and x.state='active')) and (x.expires<=now() or
    (x.state='reserved' and (not valid(x) or not eligible(x.owner_id) or not exists(
      select from deals a join rooms b on a.room=b.id where a.item=x.id and a.status='reserved' and available(x.owner_id,b.buyer)))));
 end if;
 if action in ('read','search','saved','mine','review') then
  if action='review' and not ah_staff.authorised(w) then return '{"error":"denied"}';end if;
  if cursor_id is not null then
   select ask,published into cursor_price,cursor_time from listings where id=cursor_id and (owner_id=w or visible(w,listings) or
     (action='review' and ah_staff.authorised(w)));
  end if;
  select coalesce(jsonb_agg((case when action='review' then card(w,f.x,true)-'images'-'confirmed'-'alias' else card(w,f.x,action='mine') end)||
   case when action='review' then jsonb_build_object('evidence',coalesce((select jsonb_agg(jsonb_build_object('reason',r.reason,'text',redact(r.evidence))) from reports r
    where r.item=(f.x).id and r.round=(f.x).round),'[]'),'reason',(f.x).reason)
   when action='mine' then jsonb_build_object('inquiries',(select count(*) from rooms r where r.item=(f.x).id and available(w,r.buyer)))
   else '{}'::jsonb end),'[]') into results from (
   select x from listings x where (action in ('mine','review') or x.state='active') and case
    when action='mine' then x.owner_id=w and x.state<>'withdrawn'
    when action='review' then x.owner_id<>w and x.state='review' and not exists(select from rooms h where h.item=x.id and h.buyer=w) and not exists(select from reports r where r.item=x.id and r.reporter=w and r.round=x.round)
      and not exists(select from ballots b where b.item=x.id and b.round=x.round and b.voter=w)
    else visible(w,x) and matches(x,q) and (action<>'saved' or exists(select from saved s where s.uid=w and s.item=x.id)) end
   and (cursor_id is null or case q->>'sort' when 'asc' then (x.ask,x.id)>(cursor_price,cursor_id)
    when 'desc' then (x.ask,x.id)<(cursor_price,cursor_id) else (x.published,x.id)<(cursor_time,cursor_id) end)
   order by case when q->>'sort'='asc' then x.ask end asc,case when q->>'sort'='desc' then x.ask end desc,
    case when q->>'sort'='asc' then x.id end asc,case when q->>'sort'='desc' then x.id end desc,x.published desc,x.id desc limit 16) f;
  if action='saved' then
   select coalesce(jsonb_agg(jsonb_build_object('id',id,'filters',criteria,'enabled',enabled)),'[]') into filters from watches where uid=w;
   select coalesce(jsonb_agg(card(w,f.x)),'[]') into signals from (select distinct x from hits h join watches a on a.id=h.watch
     join listings x on x.id=h.item and x.rev=h.rev where a.uid=w and a.enabled and visible(w,x) limit 16)f;
  end if;
  return jsonb_build_object('items',results,'watches',filters,'hits',signals,'moderator',ah_staff.authorised(w),
   'unread',exists(select from rooms a join listings x on a.item=x.id join messages m on m.room=a.id
   where w in(x.owner_id,a.buyer) and x.state in ('active','reserved','hold','sold') and available(w,case when w=a.buyer then x.owner_id else a.buyer end)
    and m.author<>w and m.seq>case when w=a.buyer then a.bseen else a.sseen end));
 elsif action='watch' then
  if (select count(*) from watches where uid=w)>=40 then return '{"error":"full"}';end if;
  insert into watches(uid,criteria) values(w,q) on conflict(uid,criteria) do update set enabled=true;
  return '{"ok":true}';
 elsif action in ('toggle','unwatch') then
  if action='toggle' then update watches set enabled=(p->>'on')::boolean where uid=w and id=lid;
  else delete from watches where uid=w and id=lid;end if;
  return '{"ok":true}';
 elsif action='inbox' then
  select coalesce(jsonb_agg(jsonb_build_object('thread',a.id,'listing',card(w,x),'selling',w=x.owner_id,
    'peer',case when w=a.buyer then coalesce(a.seller_name,ah17.alias(x.owner_id,x.id)) else coalesce(a.buyer_name,ah17.alias(a.buyer,a.id)) end,
    'last',m.body,'at',a.updated,'winner',exists(select from deals z where z.room=a.id and z.status='reserved'),
    'unread',m.author<>w and m.seq>case when w=a.buyer then a.bseen else a.sseen end) order by a.updated desc),'[]') into results
    from rooms a join listings x on a.item=x.id left join lateral (select * from messages where room=a.id order by seq desc limit 1)m on true
    where w in(x.owner_id,a.buyer) and x.state in ('active','reserved','hold','sold','paused','expired','withdrawn','review','removed')
     and available(w,case when w=a.buyer then x.owner_id else a.buyer end);
  return jsonb_build_object('rooms',results);
 elsif action='image' and p ? 'asset' then
  return jsonb_build_object('path',(select path from assets where id=(p->>'asset')::uuid and owner_id=w and area='market'));
 end if;
 if tid is not null then
  select item into lid from rooms where id=tid;
  if lid is null or (p ? 'ref' and lid is distinct from (p->>'ref')::uuid) then return '{"error":"closed"}';end if;
 end if;
 if lid is not null then
  if action in ('detail','image','chat') then
   select * into l from listings where id=lid;
  else select * into l from listings where id=lid for update; end if;
  if not found then return '{"error":"closed"}';end if;
  seller:=w=l.owner_id;
  if tid is not null then
   if action='chat' then select * into t from rooms where id=tid and item=lid and w in(buyer,l.owner_id);
   else select * into t from rooms where id=tid and item=lid and w in(buyer,l.owner_id) for update; end if;
   if not found then return '{"error":"closed"}';end if;
   dest:=case when seller then t.buyer else l.owner_id end;
   if not available(w,dest) then return '{"error":"closed"}';end if;
  else dest:=l.owner_id;end if;
  if action in ('detail','image') then
   if not(seller or visible(w,l) or (available(w,l.owner_id) and l.state in ('reserved','hold','sold','expired','paused')
     and exists(select from rooms where item=lid and buyer=w))
     or (action='image' and l.state='review' and ah_staff.authorised(w) and not exists(select from rooms where item=lid and buyer=w) and not exists(select from reports where item=lid and reporter=w and round=l.round))) then
     return '{"error":"closed"}';end if;
   if action='image' then
    return jsonb_build_object('path',(select case when p->>'thumb'='true' then thumb else path end from assets
     where id=(l.body->'images'->>((p->>'slot')::int-1))::uuid and area='market' and owner_id=l.owner_id and l.rev=version_no));
   end if;
   return jsonb_build_object('item',card(w,l,true)-'images');
  end if;
 end if;
 if action in ('publish','draft') then
  if lid is not null and (not seller or l.rev is distinct from version_no or l.state in ('sold','reserved','withdrawn')
   or (action='draft' and l.state<>'draft')) then return '{"error":"changed"}';end if;
  if exists(select from jsonb_array_elements_text(d->'images') f where not exists(
    select from assets a where a.id=f::uuid and a.owner_id=w and area='market')) then return '{"error":"photo"}';end if;
  state_to:='draft';
  if action='publish' then
   amount:=(d->>'askEach')::bigint*coalesce((d->>'quantity')::int,1);
   if amount is null or amount not between 1 and 1000000000 or not(d ? 'title') then return '{"error":"invalid"}'; end if;
   state_to:='active';
   if d->>'category'='Tickets' then
    policy:=ah17.rule(d);
    deadline:=least(((d->>'date')::date+1)::timestamp at time zone 'Asia/Kolkata',policy.cutoff);
    if deadline<=now() or d->>'confirmed' is distinct from 'true' or (d->>'faceEach')::bigint<(d->>'askEach')::bigint
     or policy.allowed=false or (d->>'askEach')::bigint>policy.ceiling_each or jsonb_array_length(d->'images')<>0 then return '{"error":"ticket"}';end if;
    if policy.allowed is null then state_to:='review';why:='Issuer transfer terms need review';end if;
   elsif jsonb_array_length(d->'images') not between 1 and 6 then return '{"error":"photo"}';end if;
   if p->>'flagged'='true' or l.state in ('removed','review') then
    state_to:='review';why:='Please check the listing against Market rules';end if;
  end if;
  if lid is null then
   insert into listings(owner_id,state,body,ask,expires,reason,round) values(w,state_to,d,amount,deadline,why,1) returning * into l;
  else
   update listings set body=d,rev=rev+1,state=state_to,ask=amount,expires=deadline,published=clock_timestamp(),reason=why,round=round+1
    where id=lid returning * into l;
  end if;
  return jsonb_build_object('ref',l.id,'rev',l.rev,'state',l.state);
 end if;
 if lid is null then return '{"error":"invalid"}'; end if;
 if action='save' then
  if p->>'on'='true' then
   if not visible(w,l) then return '{"error":"changed"}';end if;
   insert into saved values(w,lid) on conflict do nothing;
  else delete from saved where uid=w and item=lid;end if;
  return '{"ok":true}';
 elsif action in ('pause','withdraw','reopen','appeal','delete') then
  if not seller or version_no is distinct from l.rev or not(case action when 'pause' then l.state='active'
   when 'withdraw' then l.state in ('paused','active','review','removed','hold','expired')
   when 'delete' then l.state='draft' when 'appeal' then l.state='removed'
   else l.state in ('hold','paused') and valid(l) end) then return '{"error":"changed"}';end if;
  update listings set state=case action when 'pause' then 'paused' when 'reopen' then 'active'
    when 'appeal' then 'review' else 'withdrawn' end,rev=rev+1,round=round+case when action='appeal' then 1 else 0 end,
    published=clock_timestamp(),body=case when action='delete' then '{}' else body end where id=lid;
  return '{"ok":true}';
 elsif action='vote' then
  if seller or not ah_staff.authorised(w) or l.state<>'review' or version_no is distinct from l.rev
    or exists(select from reports where item=lid and reporter=w and round=l.round)
    or exists(select from rooms where item=lid and buyer=w)
    or exists(select from ballots where item=lid and round=l.round and voter=w) then return '{"error":"denied"}';end if;
  considered:=(p->>'keep')::boolean;
  if considered and not valid(l) then return '{"error":"ticket"}';end if;
  insert into ballots values(lid,l.round,w,considered,p->>'reason');
  if (select count(*) from ballots where item=lid and round=l.round and keep=considered and ah_staff.authorised(voter))>=2 then
   update listings set state=case when considered then 'active' else 'removed' end,reason=p->>'reason',rev=rev+1 where id=lid;
  end if;
  return '{"ok":true}';
 elsif action in ('report','block') then
  if dest=w or (tid is null and not visible(w,l)) then return '{"error":"closed"}';end if;
  if action='report' then
   if p ? 'seq' then
    select body into evidence_text from messages where room=tid and seq=(p->>'seq')::bigint and author=dest;
    if not found then return '{"error":"closed"}';end if;
   end if;
   insert into reports(item,reporter,subject,evidence,reason,round)
    values(lid,w,dest,concat_ws(' · ',note,evidence_text),p->>'reason',l.round+case when l.state='review' then 0 else 1 end);
   if l.state in ('active','reserved','hold','paused') then
    update listings set state='review',reason='Student report',rev=rev+1,round=round+1 where id=lid;end if;
  end if;
  if action='block' or p->>'block'='true' then
   insert into market_blocks values(w,dest) on conflict do nothing;
   update listings x set state='hold',rev=rev+1 where x.state='reserved' and exists(select from deals z join rooms b on b.id=z.room
    where z.item=x.id and z.status='reserved' and (x.owner_id,b.buyer) in ((w,dest),(dest,w)));
  end if;
  return '{"ok":true}';
 elsif action='start' then
  if not visible(w,l) then return '{"error":"changed"}';end if;
  insert into rooms(item,buyer) values(lid,w) on conflict(item,buyer) do update set buyer=excluded.buyer returning id into tid;
  return jsonb_build_object('thread',tid);
 end if;
 if tid is null then return '{"error":"closed"}';end if;
 if action='chat' then select * into bid from offers where room=tid and status='pending';
 else select * into bid from offers where room=tid and status='pending' for update; end if;
 select * into deal from deals where room=tid and status in ('reserved','sold');
 select split_part(trim(display_name),' ',1) into myname from public.ah_profiles where user_id=w;
 if action='chat' then
  select coalesce(jsonb_agg(jsonb_build_object('seq',m.seq,'mine',m.author=w,'text',m.body,'at',m.stamp,'price',m.price)
   order by m.seq),'[]') into results from (select * from messages where room=tid and seq>coalesce((p->>'after')::bigint,0) and
   (p->>'before' is null or seq<(p->>'before')::bigint) order by seq desc limit 50)m;
  return jsonb_build_object('messages',results,'listing',card(w,l),'agreed',case when l.state='sold' or valid(l) then deal.price end,'selling',seller,
   'me',case when seller then coalesce(t.seller_name,ah17.alias(w,lid)) else coalesce(t.buyer_name,ah17.alias(w,tid)) end,
   'shared',case when seller then t.seller_name else t.buyer_name end,'first',myname,
   'peer',case when seller then coalesce(t.buyer_name,ah17.alias(dest,tid)) else coalesce(t.seller_name,ah17.alias(dest,lid)) end,
   'offer',case when bid.id is not null and l.state='active' and valid(l) then
     jsonb_build_object('id',bid.id,'price',bid.price,'mine',bid.author=w) end);
 elsif action='seen' then
  select coalesce(max(seq),0) into c from messages where room=tid;
  update rooms set bseen=case when seller then bseen else greatest(bseen,least(c,(p->>'seq')::bigint)) end,
   sseen=case when seller then greatest(sseen,least(c,(p->>'seq')::bigint)) else sseen end where id=tid;
  return '{"ok":true}';
 end if;
 if l.state not in ('reserved','active','hold') or not valid(l) then return '{"error":"closed"}';end if;
 if action='send' then perform say(tid,w,note);return '{"ok":true}';
 elsif action='share' and p->'consent'='true' then
  update rooms set buyer_name=case when seller then buyer_name else myname end,seller_name=case when seller then myname else seller_name end where id=tid;
  return '{"ok":true}';
 end if;
 if l.rev is distinct from version_no then return '{"error":"changed"}'; end if;
 if action in ('cancel','sold') then
  if l.state<>'reserved' or deal.status is distinct from 'reserved' or
   (action='sold' and (not seller or p->'settled' is distinct from 'true'::jsonb)) then return '{"error":"changed"}';end if;
  update listings set state=case when action='sold' then 'sold' else 'hold' end,rev=rev+1 where id=lid;
  perform say(tid,w,case when action='sold' then 'Marked sold' else 'Reservation cancelled' end);
  return '{"ok":true}';
 end if;
 if l.state<>'active' then return '{"error":"reserved"}';end if;
 if action='offer' then
  if bid.id is not null or (seller and l.body->>'negotiable'='true') or
    (l.body->>'negotiable' is distinct from 'true' and (not seller or val is distinct from l.ask)) then return '{"error":"turn"}';end if;
 elsif action in ('withdrawOffer','counter','decline','accept') then
  if bid.id is null or bid.id is distinct from oid or bid.rev<>l.rev or (bid.author=w)<>(action='withdrawOffer') then
    return '{"error":"turn"}'; end if;
  if action='counter' and l.body->>'negotiable' is distinct from 'true' then return '{"error":"turn"}';end if;
 else return '{"error":"invalid"}';end if;
 if action in ('offer','counter') then
  if val is null or val not between 1 and l.ask then return '{"error":"price"}';end if;
  if action='counter' then update offers set status='superseded' where id=oid;end if;
  insert into offers(item,room,author,price,rev,status) values(lid,tid,w,val,l.rev,'pending');
  perform say(tid,w,concat_ws(' · ',case when action='offer' then 'Offer' else 'Counteroffer' end,nullif(note,'')),val);
 elsif action='accept' then
  insert into deals values(oid,lid,tid,bid.price,'reserved');
  update offers set status='accepted' where id=oid;
  update listings set state='reserved',rev=rev+1 where id=lid;
  perform say(tid,w,'Offer accepted',bid.price);
 else
  update offers set status=case when action='decline' then 'declined' else 'withdrawn' end where id=oid;
  perform say(tid,w,case when action='decline' then 'Offer declined' else 'Offer withdrawn' end);
 end if;
 return '{"ok":true}';
end $$;
create function public.ah_v3(who uuid,area_name text,op text,payload jsonb) returns jsonb
 language plpgsql security definer set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
declare
 key_id uuid:=(payload->>'token')::uuid; label text:=area_name||'/'||op; receipt intents%rowtype;
 fp text; res jsonb; fileid uuid; file_path text; thumb_path text;
 writing boolean:=op not in ('read','chat','inbox','image','search','detail','saved','mine','review','receipt');
begin
 if area_name is null or area_name not in ('market','rv') or not eligible(who) then return '{"error":"denied"}';end if;
 if op='receipt' then
  select outcome into res from intents where actor=who and token=key_id and operation=area_name||'/'||(payload->>'operation');
  return coalesce(res,'{"error":"missing"}'::jsonb);
 end if;
 if writing then
  if key_id is null then return '{"error":"invalid"}';end if;
  perform pg_advisory_xact_lock(hashtextextended(who::text,17));
  fp:=encode(sha256(convert_to((payload-'file'-'thumb'-'asset')::text,'utf8')),'hex');
  select * into receipt from intents where actor=who and operation=label and token=key_id;
  if found then
   if receipt.fingerprint<>fp then return '{"error":"replay"}';end if;
   return receipt.outcome;
  end if;
  if (select count(*) from intents where actor=who and stamp>now()-interval '1 minute')>=90 or
   (op='upload' and (select count(*) from intents where actor=who and operation=label and stamp>now()-interval '1 hour')>=40)
   then return '{"error":"slow"}'; end if;
 end if;
 if op='upload' then
  fileid:=(payload->>'asset')::uuid;
  file_path:=who::text||'/'||fileid::text||'.webp';
  thumb_path:=case when area_name='rv' then file_path else who::text||'/'||fileid::text||'-thumb.webp' end;
  if not exists(select from storage.objects where bucket_id=case when area_name='rv' then 'ah-rendezvous' else 'ah-market' end and name=file_path)
   or (area_name='market' and not exists(select from storage.objects where bucket_id='ah-market' and name=thumb_path)) then return '{"error":"photo"}';end if;
  insert into assets values(fileid,who,area_name,payload->>'digest',file_path,thumb_path,now())
    on conflict(owner_id,area,digest) do update set created=now() returning id into fileid;
  res:=jsonb_build_object('asset',fileid);
 elsif area_name='market' then res:=ah17.market(who,op,payload);
 else res:=ah17.dating(who,op,payload);end if;
 if writing then
  insert into intents(actor,operation,token,fingerprint,outcome) values(who,label,key_id,fp,res);
 end if;
 return res;
end $$;

-- Retire only explicitly registered, detached objects, under the same actor
-- lock as submit, edit and publish. Keep a durable retry queue until Storage
-- confirms deletion. Never delete directly from Supabase storage.objects.
create table ah17.retired(id uuid primary key, area text not null, path text not null, thumb text not null, queued timestamptz default now());
create index old_assets on ah17.assets(owner_id,area,created);
create function public.ah_v3_retire(who uuid,area_name text,completed uuid[] default '{}')
 returns jsonb language plpgsql security definer set search_path=pg_catalog,ah17,after_hours_private,pg_temp as $$
declare batch jsonb;
begin
 if not eligible(who) or area_name not in ('market','rv') then return '[]';end if;
 perform pg_advisory_xact_lock(hashtextextended(who::text,17));
 delete from retired where id=any(completed) and area=area_name and split_part(path,'/',1)=who::text;
 with gone as (
  delete from assets where id in (
   select a.id from assets a where owner_id=who and area=area_name and created<now()-interval '48 hours'
    and a.path=who::text||'/'||a.id::text||'.webp'
    and not exists(select from drafts d where d.owner_id=who and (d.body->'images') ? a.id::text)
    and not exists(select from listings l where l.owner_id=who and (l.body->'images') ? a.id::text)
    and not exists(select from rv_profiles r where uid=who and a.path=any(r.photos))
   order by created limit 12) returning id,area,path,thumb)
 insert into retired(id,area,path,thumb) select * from gone;
 select jsonb_agg(jsonb_build_object('id',r.id,'path',r.path,'thumb',r.thumb)) into batch
 from (select * from retired where area=area_name and split_part(path,'/',1)=who::text order by queued limit 12)r;
 return coalesce(batch,'[]');
end $$;
revoke all on function public.ah_v3_retire(uuid,text,uuid[]) from public,anon,authenticated;
grant execute on function public.ah_v3_retire(uuid,text,uuid[]) to service_role;

do $$declare r record;
begin
 for r in select tablename from pg_catalog.pg_tables where schemaname='ah17' loop
  execute format('alter table ah17.%I enable row level security',r.tablename);
 end loop;
end $$;
revoke all on all tables in schema ah17 from public,anon,authenticated,service_role;
revoke all on all sequences in schema ah17 from public,anon,authenticated,service_role;
revoke all on all functions in schema ah17 from public,anon,authenticated,service_role;
revoke all on function public.ah_v3(uuid,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.ah_v3(uuid,text,text,jsonb) to service_role;
commit;
