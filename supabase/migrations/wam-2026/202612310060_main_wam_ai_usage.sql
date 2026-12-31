-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, "Pemakaian AI" (owner, 31 Dec 2026): the count that began with Moxy (202612300020) now covers every task that
-- asks the assistant (penilaian posting, bonus syukur, foto BNS, Guess the Person, ...), for Admin WAM 2026, Verifikasi AI.
--   mw_moxy_usage           gets `task`; rows without one are Moxy's, which is what the code before this writes. `asker`
--                           may be empty: only Moxy counts people. Still never a question, answer, photo, caption or name.
--   mw_ai_usage_summary()   the numbers per task and per day (WIB), with the tokens of each model.
-- Counting of the other tasks starts when this has run and the code is live; earlier calls were never recorded.
-- Order against the deploy: BEFORE. The code before it keeps working with it; the code after it counts nothing without it
-- (every task still answers, and the card says it waits).
-- Safe to run again.
-- ROLLBACK (by hand; the other tasks' counts are lost): drop function public.mw_ai_usage_summary(integer);
--   delete from public.mw_moxy_usage where task <> 'moxy' or asker is null;
--   alter table public.mw_moxy_usage drop column task, alter column asker set not null;
begin;

alter table public.mw_moxy_usage add column if not exists task text not null default 'moxy' check (task ~ '^[a-z0-9_]{1,40}$');
alter table public.mw_moxy_usage alter column asker drop not null;

-- The last p_days days in WIB, today included, newest first; days and tasks without a call are left out.
create or replace function public.mw_ai_usage_summary(p_days integer default 30)
returns jsonb language sql stable set search_path = public, pg_temp as $$
  with picked as (
    select (asked_at at time zone 'Asia/Jakarta')::date as day, task, asker, answered, model,
      input_tokens, cache_read_tokens, cache_write_tokens, output_tokens
    from public.mw_moxy_usage
    where asked_at >= (((now() at time zone 'Asia/Jakarta')::date - (greatest(p_days, 1) - 1))::timestamp at time zone 'Asia/Jakarta')
  ), per_model as (
    select grouping(day) = 1 as by_task, day, task, model, sum(input_tokens) as input, sum(cache_read_tokens) as cache_read,
      sum(cache_write_tokens) as cache_write, sum(output_tokens) as output
    from picked where model is not null group by grouping sets ((day, model), (task, model))
  ), counted as (
    select grouping(day) = 1 as by_task, day, task, count(*) as calls, count(*) filter (where not answered) as failed
    from picked group by grouping sets ((day), (task))
  ), told as (
    select c.by_task, c.day, c.task, jsonb_build_object('calls', c.calls, 'failed', c.failed, 'models', coalesce((
      select jsonb_agg(jsonb_build_object('model', m.model, 'input', m.input, 'cacheRead', m.cache_read,
        'cacheWrite', m.cache_write, 'output', m.output) order by m.model)
      from per_model m where m.by_task = c.by_task and m.day is not distinct from c.day and m.task is not distinct from c.task), '[]'::jsonb)) as numbers
    from counted c
  )
  select jsonb_build_object(
    'people', (select count(distinct asker) from picked where task = 'moxy'),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object('task', task) || numbers order by task) from told where by_task), '[]'::jsonb),
    'days', coalesce((select jsonb_agg(jsonb_build_object('day', day) || numbers order by day desc) from told where not by_task), '[]'::jsonb)
  )
$$;
revoke all on function public.mw_ai_usage_summary(integer) from public, anon, authenticated;
grant execute on function public.mw_ai_usage_summary(integer) to service_role;

commit;
