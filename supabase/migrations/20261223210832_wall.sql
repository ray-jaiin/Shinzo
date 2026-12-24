-- Milestone 8. Service-only access. No users, fixtures or permission changes to existing modules.
create table after_hours_private.wall_items(
 id uuid primary key default gen_random_uuid(), author uuid not null references public.ah_profiles on delete cascade,
 token uuid not null, unique(author,token), created timestamptz not null default clock_timestamp(),
 root uuid references after_hours_private.wall_items on delete cascade,
 parent uuid references after_hours_private.wall_items on delete cascade,
 body text not null check(length(btrim(body)) between 1 and 1200 and (root is null or length(body)<=500)),
 options text[], picture text, portrait boolean not null default false,
 deleted boolean not null default false, removed boolean not null default false,
 check(parent is null or root is not null),
 check(root is null or (options is null and picture is null)),
 check(options is null or (picture is null and cardinality(options) between 2 and 4 and array_ndims(options)=1))
);
create index wall_home on after_hours_private.wall_items(created desc,id desc) where root is null;
create index wall_thread on after_hours_private.wall_items(root,created);
create index wall_parent on after_hours_private.wall_items(parent);
create index wall_recent on after_hours_private.wall_items(author,created);
create table after_hours_private.wall_votes(
 item uuid references after_hours_private.wall_items on delete cascade,
 voter uuid references public.ah_profiles on delete cascade, value smallint not null check(value in (-1,1)), primary key(item,voter)
);
create index wall_voter on after_hours_private.wall_votes(voter);
create table after_hours_private.wall_answers(
 item uuid references after_hours_private.wall_items on delete cascade,
 voter uuid references public.ah_profiles on delete cascade, choice smallint not null check(choice between 1 and 4), primary key(item,voter)
);
create index wall_respondent on after_hours_private.wall_answers(voter);
create table after_hours_private.wall_blocks(
 actor uuid references public.ah_profiles on delete cascade, target uuid references public.ah_profiles on delete cascade,
 primary key(actor,target), check (actor<>target)
);
create index wall_block_target on after_hours_private.wall_blocks(target);
create table after_hours_private.wall_reports(
 id uuid primary key default gen_random_uuid(), actor uuid not null references public.ah_profiles on delete cascade,
 item uuid not null references after_hours_private.wall_items on delete cascade, created timestamptz not null default now(),
 kind text not null check(kind in ('content','account','image')), reason text not null check(length(reason) between 2 and 80),
 unique(actor,item,kind)
);
create index wall_report_item on after_hours_private.wall_reports(item);
do $$
declare t text;
begin
 foreach t in array array['wall_items','wall_votes','wall_answers','wall_blocks','wall_reports'] loop
  execute format('alter table after_hours_private.%I enable row level security',t);
  execute format('revoke all on after_hours_private.%I from public,anon,authenticated',t);
 end loop;
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('ah-wall','ah-wall',false,2097152,array['image/webp']);
create policy wall_private on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id<>'ah-wall') with check(bucket_id<>'ah-wall');

create function after_hours_private.wall_peer(viewer uuid,peer uuid) returns boolean
 language sql stable set search_path='' as $$
 select after_hours_private.scene_member(peer) and not after_hours_private.scene_blocked(viewer,peer)
 and not exists(select from after_hours_private.wall_blocks where
 (actor=viewer and target=peer) or (actor=peer and target=viewer))
$$;
-- Apply the same audience check to list, thread, direct media reads and actions on descendants.
create function after_hours_private.wall_visible(viewer uuid,x after_hours_private.wall_items) returns boolean
 language sql stable set search_path='' as $$
 select not x.deleted and not x.removed and after_hours_private.wall_peer(viewer,x.author)
 and not exists(select from after_hours_private.wall_items ancestor where ancestor.id in (x.root,x.parent)
 and (ancestor.removed or ancestor.deleted or not after_hours_private.wall_peer(viewer,ancestor.author)))
$$;
revoke all on function after_hours_private.wall_peer(uuid,uuid),
 after_hours_private.wall_visible(uuid,after_hours_private.wall_items) from public,anon,authenticated,service_role;

create function public.ah_wall(who uuid,op text,payload jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $$
declare
 item_id uuid:=(payload->>'id')::uuid; tok uuid:=(payload->>'token')::uuid; inserted uuid;
 x after_hours_private.wall_items%rowtype; own public.ah_profiles%rowtype;
 content text:=btrim(payload->>'text'); opts text[]; pick int:=(payload->>'value')::int;
 feed jsonb; item_time timestamptz:=clock_timestamp();
begin
 if not after_hours_private.scene_member(who) then return '{"error":"denied"}'; end if;
 select * into own from public.ah_profiles where user_id=who;
 if op='read' then
  if item_id is not null and not exists(select from after_hours_private.wall_items a where a.id=item_id and a.root is null
    and after_hours_private.wall_visible(who,a)) then return '{"error":"unavailable"}'; end if;
  -- Return campus names and aggregates only. Never send storage paths, user ids, private settings or voter lists.
  with visible as materialized (
    select i.* from after_hours_private.wall_items i where
    (item_id is null or i.id=item_id or i.root=item_id) and after_hours_private.wall_visible(who,i)
  ), counts as (select root,count(*) as n from visible where root is not null group by root)
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id',i.id,'root',i.root,'parent',i.parent,'created',i.created,'text',i.body,
    'name',p.display_name,'branch',p.programme,'year',p.graduation_year,
    'avatar',i.portrait and p.show_photo,'image',i.picture is not null,'mine',i.author=who,
    'score',v.score,'vote',v.vote,'replies',coalesce(c.n,0),
    'options',i.options,'pick',case when i.options is not null then
      coalesce((select a.choice from after_hours_private.wall_answers a where a.item=i.id and a.voter=who),0) end,
    'totals',case when i.options is not null then
     (select jsonb_agg((select count(*) from after_hours_private.wall_answers a
      where a.item=i.id and a.choice=k and after_hours_private.wall_peer(who,a.voter)) order by k)
      from generate_series(1,cardinality(i.options)) k) end
  )) order by i.created desc,i.id desc),'[]') into feed
  from visible i join public.ah_profiles p on p.user_id=i.author left join counts c on c.root=i.id
  cross join lateral (select coalesce(sum(t.value),0) score,coalesce(max(t.value) filter(where t.voter=who),0) vote
   from after_hours_private.wall_votes t where t.item=i.id and after_hours_private.wall_peer(who,t.voter)) v
  where item_id is not null or i.root is null;
  return jsonb_build_object('now',item_time,'items',feed,'me',jsonb_build_object(
   'name',own.display_name,'branch',own.programme,'year',own.graduation_year,'canAttach',own.show_photo));
 end if;
 if op in ('post','reply') then
  perform 1 from public.ah_profiles where user_id=who for update;
  select id into inserted from after_hours_private.wall_items where author=who and token=tok;
  if found then return jsonb_build_object('id',inserted,'duplicate',true); end if;
  if tok is null or content is null or length(content) not between 1 and (case when op='post' then 1200 else 500 end)
    or content !~ '[^[:space:]]' then return '{"error":"invalid"}'; end if;
  if (select count(*) from after_hours_private.wall_items where author=who and created>clock_timestamp()-interval '1 minute')>=12
    then return '{"error":"slow"}'; end if;
 end if;
 if op='post' then
  if payload ? 'options' then
   select array_agg(btrim(val) order by n) into opts from jsonb_array_elements_text(payload->'options') with ordinality t(val,n);
   if opts is null or cardinality(opts) not between 2 and 4 or payload ? 'picture'
     or exists(select from unnest(opts) o where o is null or length(o) not between 1 and 60)
     or (select count(distinct lower(o)) from unnest(opts) o)<>cardinality(opts)
    then return '{"error":"invalid"}'; end if;
  end if;
  insert into after_hours_private.wall_items(author,token,body,options,picture,portrait)
    values(who,tok,content,opts,payload->>'picture',own.show_photo and coalesce(payload->'attach'='true'::jsonb,false))
    returning id into inserted;
  return jsonb_build_object('id',inserted);
 end if;
 select * into x from after_hours_private.wall_items where id=item_id for update;
 if not found or not after_hours_private.wall_visible(who,x) then return '{"error":"unavailable"}'; end if;
 if op='image' then
   if payload->>'kind'='avatar' and x.portrait and exists(select from public.ah_profiles where user_id=x.author and show_photo)
     then return jsonb_build_object('path',x.author::text||'/portrait.webp'); end if;
   if payload->>'kind'='image' and x.picture is not null then return jsonb_build_object('path',x.picture); end if;
   return '{"error":"unavailable"}';
 elsif op='delete' then
   if x.author<>who then return '{"error":"denied"}'; end if;
   update after_hours_private.wall_items set deleted=true where id=x.id;
   return '{"ok":true}';
 elsif op='reply' then
   if x.parent is not null then return '{"error":"invalid"}'; end if;
   insert into after_hours_private.wall_items(author,token,root,parent,body,portrait) values(
    who,tok,coalesce(x.root,x.id),case when x.root is not null then x.id end,content,
    own.show_photo and coalesce(payload->'attach'='true'::jsonb,false)) returning id into inserted;
   return jsonb_build_object('id',inserted);
 end if;
 if x.author=who then return '{"error":"own"}'; end if;
 if op='vote' then
   if pick is null or pick not in (-1,0,1) then return '{"error":"invalid"}'; end if;
   if pick=0 then delete from after_hours_private.wall_votes where item=x.id and voter=who;
   else insert into after_hours_private.wall_votes values(x.id,who,pick)
    on conflict(item,voter) do update set value=excluded.value; end if;
 elsif op='poll' then
   if x.options is null or pick is null or pick not between 0 and cardinality(x.options) then return '{"error":"invalid"}'; end if;
   if pick=0 then delete from after_hours_private.wall_answers where item=x.id and voter=who;
   else insert into after_hours_private.wall_answers values(x.id,who,pick)
    on conflict(item,voter) do update set choice=excluded.choice; end if;
 elsif op='report' then
   if payload->>'kind'='image' and x.picture is null then return '{"error":"invalid"}'; end if;
   insert into after_hours_private.wall_reports(actor,item,kind,reason)
     values(who,x.id,payload->>'kind',payload->>'reason') on conflict do nothing;
 elsif op='block' then
   insert into after_hours_private.wall_blocks values(who,x.author) on conflict do nothing;
 else return '{"error":"invalid"}'; end if;
 return '{"ok":true}';
end $$;
revoke all on function public.ah_wall(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ah_wall(uuid,text,jsonb) to service_role;
