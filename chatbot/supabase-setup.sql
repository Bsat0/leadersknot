-- Knot AI usage limit + chat history.
-- Each visitor (IP address) gets a budget of usage points in any rolling 3-hour window.
-- Points per answer = input tokens + 5 × output tokens (reported by Claude after each answer).
-- Each answer's row also keeps what the user asked (user_input) and what Knot AI answered (model_output).
-- Run this ONCE in Supabase: open your project → SQL Editor → New query → paste everything → Run.
-- It's safe to run again.

-- 0) Remove the earlier "30 questions a day" version.
drop function if exists public.use_chat_quota(text, int);
drop table if exists public.chat_usage;
drop function if exists public.log_chat(text, text, text, text, int, text);  -- short-lived separate chat log
drop table if exists public.chat_logs;

-- 1) One row per answer: who (hashed IP, not readable), when, and how many points it used.
create table if not exists public.chat_usage_events (
  id      bigint generated always as identity primary key,
  ip_hash text        not null,
  at      timestamptz not null default now(),
  units   int         not null
);
create index if not exists chat_usage_events_ip_at on public.chat_usage_events (ip_hash, at);

-- Chat history columns (empty for the small keyword lookups that run before some answers).
alter table public.chat_usage_events add column if not exists user_input   text;  -- what the user asked
alter table public.chat_usage_events add column if not exists model_output text;  -- what Knot AI answered
alter table public.chat_usage_events add column if not exists chat_id      text;  -- groups one conversation

-- 2) Lock the table: with row level security on and no policies, the public key can't read or change it directly.
alter table public.chat_usage_events enable row level security;

-- 3) Check a visitor's allowance: points used in the window, whether they may ask, and (when over budget)
--    how many seconds until enough old usage slides out of the window.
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
  -- Tidy up: old keyword-lookup rows (no chat text) are deleted after a day; rows with a chat are kept.
  delete from public.chat_usage_events where at < now() - interval '1 day' and user_input is null;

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

-- 4) Record one answer: its points, and the question and answer text (long texts are cut so rows stay small).
drop function if exists public.record_chat_usage(text, int);
create or replace function public.record_chat_usage(
  p_ip_hash text, p_units int, p_user_input text default null, p_model_output text default null, p_chat_id text default null
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.chat_usage_events (ip_hash, units, user_input, model_output, chat_id)
  values (p_ip_hash, least(greatest(p_units, 0), 100000), left(p_user_input, 8000), left(p_model_output, 20000), left(p_chat_id, 64));
$$;

revoke all on function public.check_chat_allowance(text, int, int) from public;
revoke all on function public.record_chat_usage(text, int, text, text, text) from public;
grant execute on function public.check_chat_allowance(text, int, int) to anon;
grant execute on function public.record_chat_usage(text, int, text, text, text) to anon;

-- Optional: usage in the last 24 hours (run in the SQL Editor; only you can, from the dashboard).
-- select date_trunc('hour', at) as hour, count(distinct ip_hash) as visitors, count(*) as answers, sum(units) as points
-- from public.chat_usage_events group by 1 order by 1 desc;

-- Optional: the latest 50 chats.
-- select at, chat_id, user_input, left(model_output, 200) as answer_start, units as points
-- from public.chat_usage_events where user_input is not null order by at desc limit 50;
