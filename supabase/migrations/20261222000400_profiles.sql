begin;
create table public.ah_programmes(
 name text primary key check(length(name) between 1 and 90)
);
insert into public.ah_programmes values ('Computer Science and Engineering'),
 ('Computer Science and Artificial Intelligence'),('Information Technology'),
 ('Electronics and Communication Engineering'),('Electrical Engineering'),
 ('Mechanical Engineering'),('Biotechnology'),('Mathematics and Computing'),
 ('Other NSUT programme');
alter table public.ah_programmes enable row level security;
revoke all on public.ah_programmes from public,anon,authenticated;
grant select on public.ah_programmes to authenticated;
create policy programme_read on public.ah_programmes for select to authenticated
 using ((select public.ah_eligible()));

create table public.ah_profiles (
 user_id uuid primary key references auth.users on delete cascade,
 display_name text not null default '' check(length(display_name)<=60 and display_name !~ '[[:cntrl:]@]'),
 programme text references public.ah_programmes(name),
 graduation_year integer check(graduation_year between 2026 and 2100),
 bio text not null default '' check(length(bio)<=280),
 interests text[] not null default '{}' check(cardinality(interests)<=8 and
   coalesce(array_ndims(interests),1)=1 and length(array_to_string(interests,','))<=247),
 living text check(living in ('Day scholar','Hostel','PG / rented accommodation')),
 show_living boolean not null default false check(not show_living or living is not null),
 show_photo boolean not null default false,
 share_intro boolean not null default false,
 complete boolean not null default false,
 check(not complete or (length(btrim(display_name))>=2 and programme is not null and graduation_year is not null))
);
alter table public.ah_profiles enable row level security;
revoke all on public.ah_profiles from public,anon,authenticated;
grant select,insert,update on public.ah_profiles to authenticated;
create policy profile_owner on public.ah_profiles for all to authenticated
 using (user_id=(select auth.uid()) and (select public.ah_eligible()))
 with check (user_id=(select auth.uid()) and (select public.ah_eligible()));

-- The app sanitizes bytes on the server before writing to a single fixed path.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('ah-portraits','ah-portraits',false,2097152,array['image/webp']);
create policy portrait_owner on storage.objects for select to authenticated
 using (bucket_id='ah-portraits' and name=(select auth.uid())::text||'/portrait.webp'
 and (select public.ah_eligible()));
-- No client writes, even in the presence of a broader permissive storage policy.
create policy portrait_read_fence on storage.objects as restrictive for select to authenticated
 using(bucket_id<>'ah-portraits' or (name=(select auth.uid())::text||'/portrait.webp' and (select public.ah_eligible())));
create policy portrait_anon_fence on storage.objects as restrictive for all to anon
 using(bucket_id<>'ah-portraits') with check(bucket_id<>'ah-portraits');
create policy portrait_no_insert on storage.objects as restrictive for insert to authenticated
 with check(bucket_id<>'ah-portraits');
create policy portrait_no_update on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'ah-portraits') with check(bucket_id<>'ah-portraits');
create policy portrait_no_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'ah-portraits');
commit;
