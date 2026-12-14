-- Knot AI usage limit: each visitor (IP address) gets a budget of usage points in any rolling 3-hour window.
-- Points per answer = input tokens + 5 × output tokens (reported by Claude after each answer).
-- Run this ONCE in Supabase: open your project → SQL Editor → New query → paste everything → Run.
-- It's safe to run again.

-- 0) Remove the earlier "30 questions a day" version.
drop function if exists public.use_chat_quota(text, int);
drop table if exists public.chat_usage;

-- 1) One row per answer: who (hashed IP, not readable), when, and how many points it used.
create table if not exists public.chat_usage_events (
  id      bigint generated always as identity primary key,
  ip_hash text        not null,
  at      timestamptz not null default now(),
  units   int         not null
);
create index if not exists chat_usage_events_ip_at on public.chat_usage_events (ip_hash, at);

-- 2) Lock the table: with row level security on and no policies, the public key can't read or change it directly.
alter table public.chat_usage_events enable row level security;

-- 3) Check a visitor's allowance: points used in the window, whether they may ask, and (when over budget)
--    how many seconds until enough old usage slides out of the window. Also deletes records older than a day.
create or replace function public.check_chat_allowance(p_ip_hash text, p_budget int, p_window_minutes int)
returns table (allowed boolean, used bigint, retry_after_seconds int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_since timestamptz := now() - make_interval(mins => p_window_minutes);
  v_used  bigint;
  v_retry int := 0;
begin
  delete from public.chat_usage_events where at < now() - interval '1 day';

  select coalesce(sum(units), 0) into v_used
  from public.chat_usage_events
  where ip_hash = p_ip_hash and at > v_since;

  if v_used >= p_budget then
    select ceil(extract(epoch from (e.at + make_interval(mins => p_window_minutes) - now())))::int
      into v_retry
    from (
      select at, sum(units) over (order by at, id) as cum
      from public.chat_usage_events
      where ip_hash = p_ip_hash and at > v_since
    ) e
    where v_used - e.cum < p_budget
    order by e.at
    limit 1;
  end if;

  return query select v_used < p_budget, v_used, greatest(coalesce(v_retry, 0), 0);
end;
$$;

-- 4) Record the points one answer used (capped, so a bad call can't write a huge number).
create or replace function public.record_chat_usage(p_ip_hash text, p_units int)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.chat_usage_events (ip_hash, units)
  values (p_ip_hash, least(greatest(p_units, 0), 100000));
$$;

revoke all on function public.check_chat_allowance(text, int, int) from public;
revoke all on function public.record_chat_usage(text, int) from public;
grant execute on function public.check_chat_allowance(text, int, int) to anon;
grant execute on function public.record_chat_usage(text, int) to anon;

-- Optional: usage in the last 24 hours (run in the SQL Editor; only you can, from the dashboard).
-- select date_trunc('hour', at) as hour, count(distinct ip_hash) as visitors, count(*) as answers, sum(units) as points
-- from public.chat_usage_events group by 1 order by 1 desc;
