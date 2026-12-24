-- No account selection or grants. Existing staff rows must be reconciled first.
create table ah_staff.owner (
 singleton boolean primary key default true check (singleton),
 uid uuid not null unique references public.ah_profiles(user_id) on delete cascade
);
alter table ah_staff.owner enable row level security;
revoke all on ah_staff.owner from public,anon,authenticated,service_role;
alter table after_hours_private.moderators add constraint moderator_requires_owner
 foreign key(uid) references ah_staff.owner(uid) on delete cascade;

create or replace function ah_staff.authorised(w uuid) returns boolean language sql stable set search_path='' as $$
 select exists(
  select from ah_staff.owner o join ah_staff.administrators a using(uid)
  join after_hours_private.moderators m using(uid)
  where o.uid=w and least(a.expires,m.expires)>now()
  and after_hours_private.scene_member(w))
$$;
revoke all on function ah_staff.authorised(uuid) from public,anon,authenticated,service_role;

-- Preserve the original student workflows. Only the owner may use the moderation branch.
alter function public.ah_activity(uuid,text,jsonb) set schema ah_staff;
revoke all on function ah_staff.ah_activity(uuid,text,jsonb) from public,anon,authenticated,service_role;
create function ah_staff.activity_gate(who uuid,op text,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if op is null or op not in ('read','count','seen','seenAll','appeal','deletion','message') then
   if not ah_staff.authorised(who) then return '{"error":"denied"}'; end if;
 end if;
 result:=ah_staff.ah_activity(who,op,payload);
 if op='read' and result ? 'moderator' then
   return result || jsonb_build_object('moderator',ah_staff.authorised(who));
 end if;
 return result;
end $$;
revoke all on function ah_staff.activity_gate(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function ah_staff.activity_gate(uuid,text,jsonb) to service_role;
create function public.ah_activity(who uuid,op text,payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select ah_staff.activity_gate(who,op,payload)
$$;
revoke all on function public.ah_activity(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.ah_activity(uuid,text,jsonb) to service_role;
