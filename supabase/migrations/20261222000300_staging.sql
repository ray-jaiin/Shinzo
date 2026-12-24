begin;
-- Dedicated staging project only. Approval means the operator checked both conditions.
create table after_hours_private.pilot (
  email text primary key check (email = lower(btrim(email)) and length(email)<=254),
  adult_checked boolean not null default false,
  student_checked boolean not null default false,
  expires_at timestamptz not null,
  last_send timestamptz,
  attempt_start timestamptz,
  attempts integer not null default 0
);
alter table after_hours_private.pilot enable row level security;
revoke all on after_hours_private.pilot from public, anon, authenticated;

create function after_hours_private.approved(address text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists(select from after_hours_private.pilot p
   where p.email = lower(address) and p.adult_checked and p.student_checked
   and p.expires_at > now()
   and p.email ~ '^[a-z0-9][a-z0-9._+-]{0,63}@[a-z0-9.-]+$'
   and after_hours_private.domain_allowed(split_part(p.email,'@',2)));
$$;
revoke all on function after_hours_private.approved(text) from public, anon, authenticated;

-- Also applies when a client goes straight to Supabase Auth.
create function after_hours_private.guard_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 if tg_op='UPDATE' and old.email is distinct from new.email then
   raise exception 'Email changes disabled in staging';
 end if;
 if not after_hours_private.approved(new.email) then
   raise exception 'Staging access denied';
 end if;
 return new;
end $$;
revoke all on function after_hours_private.guard_signup() from public,anon,authenticated;
create trigger after_hours_registration before insert or update of email on auth.users
 for each row execute function after_hours_private.guard_signup();

-- Counters are atomic across Next.js processes. Only the server may call this.
create function public.ah_attempt(address text, sending boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
 if not after_hours_private.approved(address) then return false; end if;
 if sending then
   update after_hours_private.pilot set last_send=now()
     where email=address and (last_send is null or last_send <= now()-interval '60 seconds');
 else
   update after_hours_private.pilot set
     attempts=case when attempt_start > now()-interval '10 minutes' then attempts+1 else 1 end,
     attempt_start=case when attempt_start > now()-interval '10 minutes' then attempt_start else now() end
     where email=address and (attempt_start is null or attempts < 6 or attempt_start <= now()-interval '10 minutes');
 end if;
 return found;
end $$;
revoke all on function public.ah_attempt(text,boolean) from public,anon,authenticated;
grant execute on function public.ah_attempt(text,boolean) to service_role;

-- Check current Auth records, including revoked sessions and current email confirmation.
create function public.ah_eligible() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select from auth.users u join auth.sessions s on s.user_id=u.id
 where u.id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
 and (s.not_after is null or s.not_after>now()) and u.email_confirmed_at is not null
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
 and after_hours_private.approved(u.email));
$$;
revoke all on function public.ah_eligible() from public,anon;
grant execute on function public.ah_eligible() to authenticated;
commit;
