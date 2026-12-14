-- Knot AI daily question limit, per visitor (IP address).
-- Run this ONCE in Supabase: open your project → SQL Editor → New query → paste everything → Run.

-- 1) One row per visitor per day. IPs are stored hashed (not readable), never as plain addresses.
create table if not exists public.chat_usage (
  ip_hash text not null,
  day     date not null,
  count   int  not null default 0,
  primary key (ip_hash, day)
);

-- 2) Lock the table: with row level security on and no policies, the public (anon) key
--    cannot read, change or delete anything in it directly.
alter table public.chat_usage enable row level security;

-- 3) The only thing the public key may do: count one question for a visitor and say if it's allowed.
--    Days follow Beirut time, so the limit resets at midnight in Lebanon.
create or replace function public.use_chat_quota(p_ip_hash text, p_limit int)
returns table (allowed boolean, used int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day   date := (now() at time zone 'Asia/Beirut')::date;
  v_count int;
begin
  insert into public.chat_usage (ip_hash, day, count)
  values (p_ip_hash, v_day, 1)
  on conflict (ip_hash, day) do update set count = public.chat_usage.count + 1
  returning count into v_count;
  return query select v_count <= p_limit, v_count;
end;
$$;

revoke all on function public.use_chat_quota(text, int) from public;
grant execute on function public.use_chat_quota(text, int) to anon;

-- Optional: see today's usage (run in the SQL Editor; only you can, from the dashboard).
-- select day, count(*) as visitors, sum(count) as questions
-- from public.chat_usage group by day order by day desc;
