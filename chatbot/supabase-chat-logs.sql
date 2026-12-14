-- Knot AI chat log: every question and Knot AI's answer, so you can see how the chatbot is used.
-- Run this ONCE in Supabase: open your project → SQL Editor → New query → paste everything → Run.
-- Then read the chats in Table Editor → chat_logs (newest first: sort by "at").
-- It's safe to run again.

-- 1) One row per answer.
create table if not exists public.chat_logs (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  visitor     text,  -- scrambled IP (same visitor = same value), never the readable address
  chat_id     text,  -- groups the messages of one conversation (new on every page load or "new chat")
  question    text not null,
  answer      text,
  points      int,   -- usage points this answer cost
  stop_reason text   -- "end_turn" = finished normally; "max_tokens" = cut off by the length limit
);
create index if not exists chat_logs_at on public.chat_logs (at desc);
create index if not exists chat_logs_chat on public.chat_logs (chat_id, at);

-- 2) Lock the table: the public key can't read, change or delete chats. Only you can, from the Supabase dashboard.
alter table public.chat_logs enable row level security;

-- 3) The only thing the public key may do: add one chat (long texts are cut so the table stays small).
create or replace function public.log_chat(
  p_visitor text, p_chat_id text, p_question text, p_answer text, p_points int, p_stop_reason text
)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.chat_logs (visitor, chat_id, question, answer, points, stop_reason)
  values (left(p_visitor, 64), left(p_chat_id, 64), left(coalesce(p_question, ''), 8000),
          left(p_answer, 20000), p_points, left(p_stop_reason, 32));
$$;

revoke all on function public.log_chat(text, text, text, text, int, text) from public;
grant execute on function public.log_chat(text, text, text, text, int, text) to anon;

-- Optional, in the SQL Editor:
-- Latest 50 chats:
--   select at, chat_id, question, left(answer, 200) as answer_start, points from public.chat_logs order by at desc limit 50;
-- Questions per day:
--   select date(at at time zone 'Asia/Beirut') as day, count(*) as questions, count(distinct visitor) as visitors
--   from public.chat_logs group by 1 order by 1 desc;
-- Delete chats older than 90 days:
--   delete from public.chat_logs where at < now() - interval '90 days';
