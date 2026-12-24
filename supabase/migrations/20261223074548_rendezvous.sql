-- Private pilot. No anonymous or signed-in client can call the server RPC.
create table after_hours_private.rv_profiles (
 uid uuid primary key references public.ah_profiles(user_id) on delete cascade,
 ref uuid unique not null default gen_random_uuid(),
 details jsonb not null check(jsonb_typeof(details)='object' and (details->>'age')::int>=18),
 photos text[] not null default array[null,null]::text[],
 approved boolean not null default false,
 active boolean not null default false,
 check (cardinality(photos)=2 and (not active or array_position(photos,null) is null))
);
create table after_hours_private.rv_actions (
 actor uuid references auth.users on delete cascade,
 target uuid references auth.users on delete cascade,
 kind text check(kind in ('like','pass','block','report')),
 day_ist date not null,
 reason text,
 created_at timestamptz default now(),
 primary key(actor,target,kind), check(actor<>target)
);
create index rv_target on after_hours_private.rv_actions(target);
create index rv_daily on after_hours_private.rv_actions(actor,day_ist) where kind='like';
alter table after_hours_private.rv_profiles enable row level security;
alter table after_hours_private.rv_actions enable row level security;
revoke all on after_hours_private.rv_profiles,after_hours_private.rv_actions from public,anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('ah-rendezvous','ah-rendezvous',false,2097152,array['image/webp']);
create policy rv_server_only on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id<>'ah-rendezvous') with check(bucket_id<>'ah-rendezvous');

create function after_hours_private.rv_accepts(pref jsonb, other_profile jsonb, branch text, grad int)
returns boolean language sql immutable set search_path='' as $$
 select (pref->'seeking') ? (other_profile->>'gender')
 and (other_profile->>'age')::int between (pref->>'low')::int and (pref->>'high')::int
 and pref->>'programme' in ('',branch) and pref->>'year' in ('',grad::text)
 and pref->>'goal' in ('',other_profile->>'intent')
$$;
revoke all on function after_hours_private.rv_accepts(jsonb,jsonb,text,int) from public,anon,authenticated;

-- Only the Next server supplies who (from Auth) and the normalized, validated payload.
create function public.ah_rendezvous(who uuid, op text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me after_hours_private.rv_profiles%rowtype;
 own public.ah_profiles%rowtype;
 candidate record;
 today date;
 used int;
 old_file text;
 slot int;
begin
 if not exists(select 1 from auth.users u where id=who and email_confirmed_at is not null
   and deleted_at is null and (banned_until is null or banned_until<=now())
   and after_hours_private.approved(u.email)) then raise exception 'Not eligible'; end if;
 -- Serialize decisions per actor. Lock both parties in canonical order for interactions.
 perform 1 from public.ah_profiles where user_id=who or user_id=(
   select uid from after_hours_private.rv_profiles where ref=(payload->>'ref')::uuid)
   order by user_id for update;
 select * into own from public.ah_profiles where user_id=who and complete;
 if not found then raise exception 'Finish account setup'; end if;
 today:=(clock_timestamp() at time zone 'Asia/Kolkata')::date;
 if op='save' then
   insert into after_hours_private.rv_profiles(uid,details) values(who,payload)
   on conflict(uid) do update set details=excluded.details;
 end if;
 select * into me from after_hours_private.rv_profiles where uid=who;
 if op='photo' then
   slot:=(payload->>'slot')::int;
   if me.uid is null or slot not in (1,2) then raise exception 'Save details first'; end if;
   old_file:=me.photos[slot];
   update after_hours_private.rv_profiles set photos[slot]=payload->>'file',approved=false,active=false where uid=who;
   return jsonb_build_object('old',old_file);
 elsif op='own' then
   return jsonb_build_object('path',me.photos[(payload->>'slot')::int]);
 elsif op in ('activate','pause') then
   if me.uid is null then raise exception 'Incomplete profile'; end if;
   update after_hours_private.rv_profiles set active=(op='activate') where uid=who returning * into me;
 end if;
 select count(*) into used from after_hours_private.rv_actions where actor=who and kind='like' and day_ist=today;
 if me.active and me.approved then
   select d.uid,d.ref,d.photos,p.programme,p.graduation_year into candidate
   from after_hours_private.rv_profiles d
   join public.ah_profiles p on p.user_id=d.uid
   join auth.users u on u.id=d.uid
   where d.active and d.approved and p.complete and d.uid<>who
    and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
    and after_hours_private.approved(u.email)
    and after_hours_private.rv_accepts(me.details,d.details,p.programme,p.graduation_year)
    and after_hours_private.rv_accepts(d.details,me.details,own.programme,own.graduation_year)
    and not exists(select 1 from after_hours_private.rv_actions a where
      (a.actor=who and a.target=d.uid and (a.kind<>'pass' or a.day_ist=today))
      or (a.target=who and a.actor=d.uid and a.kind in ('block','report')))
   order by d.ref limit 1;
   if found then
     if op='read' then
       return jsonb_build_object('card',jsonb_build_object('ref',candidate.ref,'programme',candidate.programme,
        'year',candidate.graduation_year),'details',me.details,'active',true,'approved',true,'remaining',10-used,'photos',array[true,true]);
     elsif candidate.ref=(payload->>'ref')::uuid then
       if op='view' then return jsonb_build_object('path',candidate.photos[(payload->>'slot')::int]); end if;
       if op='like' and used>=10 then return jsonb_build_object('limit',true); end if;
       if op in ('like','pass','block','report') then
         insert into after_hours_private.rv_actions(actor,target,kind,day_ist,reason)
          values(who,candidate.uid,op,today,payload->>'reason')
          on conflict(actor,target,kind) do update set day_ist=today,created_at=now() where excluded.kind='pass';
         return jsonb_build_object('ok',true);
       end if;
     end if;
   end if;
 end if;
 if op not in ('read','activate','pause','save') then return jsonb_build_object('unavailable',true); end if;
 return jsonb_build_object('details',me.details,'active',me.active,'approved',me.approved,
   'remaining',10-used,'photos',array[me.photos[1] is not null,me.photos[2] is not null]);
end $$;
revoke all on function public.ah_rendezvous(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ah_rendezvous(uuid,text,jsonb) to service_role;
