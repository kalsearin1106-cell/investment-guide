create or replace function public.finance_admin_audience_summary(p_days integer default 30, p_audience text default 'all')
returns jsonb language sql security invoker set search_path = '' as $$
with period as (
  select (now() at time zone 'Asia/Seoul')::date as today,
    greatest(1,least(p_days,90)) as days
), all_recent as (
  select e.* from public.usage_events e, period p
  where e.created_at >= (p.today - (p.days - 1))::timestamp at time zone 'Asia/Seoul'
    and not exists (
      select 1
      from public.customer_profiles cp
      join public.finance_admins fa on lower(btrim(cp.email)) = fa.email
      where cp.user_id = e.user_id
    )
), recent as (
  select * from all_recent where p_audience='all'
    or (p_audience='member' and user_id is not null)
    or (p_audience='guest' and user_id is null)
), audience_counts as (
  select case when user_id is null then 'guest' else 'member' end as audience,
    count(distinct visit_id) as visits,
    count(*) filter(where event_name='page_view' or (event_name='feature_use' and properties->>'action'='view')) as page_views,
    count(*) filter(where event_name in ('analysis','pattern','backtest') or (event_name='feature_use' and properties->>'action'='run')) as runs
  from all_recent group by 1
), by_audience as (
  select a.audience,coalesce(c.visits,0) as visits,coalesce(c.page_views,0) as page_views,coalesce(c.runs,0) as runs
  from (values ('member'),('guest')) a(audience) left join audience_counts c using(audience)
), day_counts as (
  select (created_at at time zone 'Asia/Seoul')::date as day,
    count(*) filter(where event_name = 'page_view' or (event_name = 'feature_use' and properties->>'action' = 'view')) as page_views,
    count(distinct visit_id) as visits, count(distinct user_id) as active_members,
    count(distinct visit_id) filter(where user_id is null) as guest_visits,
    count(distinct visit_id) filter(where user_id is not null) as member_visits
  from recent group by 1
), by_day as (
  select d::date as day, coalesce(c.visits,0) as visits,
    coalesce(c.page_views,0) as page_views, coalesce(c.active_members,0) as active_members,
    coalesce(c.guest_visits,0) as guest_visits, coalesce(c.member_visits,0) as member_visits
  from period p cross join lateral pg_catalog.generate_series((p.today - (p.days - 1))::timestamp,p.today::timestamp,interval '1 day') d
  left join day_counts c on c.day = d::date
), by_event as (
  select event_name, count(*) as count from recent group by 1
), by_stock as (
  select properties->>'symbol' as symbol, count(*) as count from recent
  where (event_name in ('analysis','pattern','backtest') or (event_name='feature_use' and properties->>'action'='run'))
    and properties->>'symbol' is not null
  group by 1 order by 2 desc,1 limit 10
), feature_events as (
  select user_id, visit_id, event_name, properties,
    case when event_name='page_view' then properties->>'view'
      when event_name='feature_use' then properties->>'feature'
      when event_name='preset_save' then 'pattern'
      when event_name in ('analysis','pattern','backtest') then event_name end as feature
  from recent
), by_feature as (
  select feature,
    count(*) filter(where event_name='page_view' or (event_name='feature_use' and properties->>'action'='view')) as views,
    count(*) filter(where event_name in ('analysis','pattern','backtest') or (event_name='feature_use' and properties->>'action'='run')) as runs,
    count(*) filter(where event_name='preset_save' or (event_name='feature_use' and properties->>'action'='save')) as saves,
    count(distinct user_id) as members,
    count(distinct visit_id) filter(where user_id is null) as guest_visits
  from feature_events where feature is not null group by 1
), stored_data as (
  select a.user_id, e.key as section,
    case when e.key='portfolio' and jsonb_typeof(e.value)='object' then
      (case when jsonb_typeof(e.value->'holdings')='array' then jsonb_array_length(e.value->'holdings') else 0 end)
      + (select count(*) from jsonb_each(case when jsonb_typeof(e.value->'cash')='object' then e.value->'cash' else '{}'::jsonb end) cash where cash.value <> 'null'::jsonb)
    when jsonb_typeof(e.value)='array' then jsonb_array_length(e.value)
    when jsonb_typeof(e.value)='object' and e.value <> '{}'::jsonb then 1
    else 0 end as items
  from public.customer_accounts a cross join lateral jsonb_each(a.data) e
  where e.key not in ('features','imported')
  union all
  select a.user_id, 'features.' || e.key as section,
    case when jsonb_typeof(e.value)='array' then jsonb_array_length(e.value)
      when jsonb_typeof(e.value)='object' and e.value <> '{}'::jsonb then 1 else 0 end
  from public.customer_accounts a cross join lateral jsonb_each(
    case when jsonb_typeof(a.data->'features')='object' then a.data->'features' else '{}'::jsonb end) e
), by_data as (
  select section, count(distinct user_id) filter(where items > 0) as members,
    coalesce(sum(items) filter(where items > 0),0) as items
  from stored_data group by 1 having count(*) filter(where items > 0) > 0
)
select jsonb_build_object(
  'days', (select days from period),
  'audience', p_audience,
  'audienceStats', (select jsonb_agg(to_jsonb(by_audience) order by audience) from by_audience),
  'members', (select count(*) from public.customer_profiles),
  'newMembers', (select count(*) from public.customer_profiles, period p where joined_at >= (p.today - (p.days - 1))::timestamp at time zone 'Asia/Seoul'),
  'activeMembers', (select count(distinct user_id) from recent),
  'visits', (select count(distinct visit_id) from recent),
  'pageViews', (select count(*) from recent where event_name='page_view' or (event_name='feature_use' and properties->>'action'='view')),
  'savedMembers', (select count(distinct user_id) from stored_data where items > 0),
  'daily', coalesce((select jsonb_agg(to_jsonb(by_day) order by day) from by_day), '[]'::jsonb),
  'events', coalesce((select jsonb_agg(to_jsonb(by_event) order by count desc,event_name) from by_event), '[]'::jsonb),
  'popularStocks', coalesce((select jsonb_agg(to_jsonb(by_stock) order by count desc,symbol) from by_stock), '[]'::jsonb),
  'featureUsage', coalesce((select jsonb_agg(to_jsonb(by_feature) order by (views+runs+saves) desc,feature) from by_feature), '[]'::jsonb),
  'dataStats', coalesce((select jsonb_agg(to_jsonb(by_data) order by members desc,section) from by_data), '[]'::jsonb)
);
$$;
revoke all on function public.finance_admin_audience_summary(integer,text) from public, anon, authenticated;
grant execute on function public.finance_admin_audience_summary(integer,text) to service_role;

-- Backward compatibility for deployed older clients.
create or replace function public.finance_admin_summary(p_days integer default 30)
returns jsonb language sql security invoker set search_path = '' as $$
  select public.finance_admin_audience_summary(p_days,'all');
$$;
revoke all on function public.finance_admin_summary(integer) from public, anon, authenticated;
grant execute on function public.finance_admin_summary(integer) to service_role;

-- Anonymous records are limited to 90 days, cleaned daily (UTC).
create extension if not exists pg_cron;
select cron.schedule('finance-anonymous-usage-retention','17 18 * * *',
  $job$delete from public.usage_events where user_id is null and created_at < now() - interval '90 days';$job$);
