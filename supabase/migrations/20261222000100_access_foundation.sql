-- Run as migration owner. No app role may list or change admission rules.
begin;
create schema after_hours_private;
revoke all on schema after_hours_private from public, anon, authenticated;

create table after_hours_private.student_domains (
  domain text primary key check (
    length(domain) between 3 and 253 and
    domain ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?([.][a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'
  ),
  enabled boolean not null default false,
  created_at timestamptz not null default now()
);
alter table after_hours_private.student_domains enable row level security;
revoke all on after_hours_private.student_domains from public, anon, authenticated;
create policy deny_client_access on after_hours_private.student_domains
  as restrictive for all to anon, authenticated using (false) with check (false);

-- Reserved for trusted registration code. Empty allowlist denies everything.
create function after_hours_private.domain_allowed(candidate text)
returns boolean language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from after_hours_private.student_domains
    where enabled and domain = lower(candidate)
  );
$$;
revoke all on function after_hours_private.domain_allowed(text) from public, anon, authenticated;
commit;
