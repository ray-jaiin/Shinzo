-- Operator-only snapshot. No new tables, tracking IDs, public endpoints or writes.
-- NULL means fewer than five distinct contributors, including zero.
-- Current rows only. Votes and RSVPs have no reliable action timestamps.
with bounds as (
  select (date_trunc('day', statement_timestamp() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata') as today
), activity as (
  select author as person, created, case when root is null then 'Wall posts' else 'Wall replies' end as label
    from after_hours_private.wall_items where not deleted and not removed
  union all select host,created,'Scene plans' from after_hours_private.scene_events where not cancelled and not removed
  union all select uid,created,'Scene comments' from after_hours_private.scene_comments where not removed
), recent as (
  select * from activity cross join bounds where created>=today-interval '6 days' and created<=statement_timestamp()
), measures as (
  select 'Campus profiles completed' as metric, count(*) as amount,count(distinct user_id) as people
    from public.ah_profiles where complete
  union all select 'Campus contributors today',count(distinct person),count(distinct person) from recent where created>=today
  union all select 'Campus contributors (7 days)',count(distinct person),count(distinct person) from recent
  union all select 'Contributed on multiple days (7 days)', count(*),count(*) from (
    select person from recent group by person having count(distinct (created at time zone 'Asia/Kolkata')::date)>1
  ) x
  union all select s.label||' (7 days)',count(r.person),count(distinct r.person)
    from (values ('Wall posts'),('Wall replies'),('Scene plans'),('Scene comments')) as s(label)
    left join recent r using(label) group by s.label
  union all select 'Current votes on retained Wall items',count(*),count(distinct v.voter)
    from after_hours_private.wall_votes v join after_hours_private.wall_items w on w.id=v.item where not w.removed and not w.deleted
  union all select 'Confirmed RSVPs on upcoming plans',count(*),count(distinct r.uid)
    from after_hours_private.scene_responses r join after_hours_private.scene_events e on e.id=r.event
    where r.state='approved' and not e.cancelled and not e.removed and e.starts>=statement_timestamp()
  union all select 'Approved active dating profiles',count(*),count(distinct uid)
    from after_hours_private.rv_profiles where approved and active
  union all select 'Retained likes (7 days)',count(*),count(distinct actor)
    from after_hours_private.rv_actions cross join bounds where kind='like' and created_at>=today-interval '6 days'
  union all select 'Match threads created (7 days)',count(distinct id),count(distinct person)
    from after_hours_private.rv_threads cross join bounds cross join lateral (values(lo),(hi)) p(person)
    where created_at>=today-interval '6 days'
  union all select 'Retained messages (7 days)',count(*),count(distinct author)
    from after_hours_private.rv_messages cross join bounds where sent>=today-interval '6 days'
)
select metric,case when people>=5 then amount end as total from measures order by metric;
