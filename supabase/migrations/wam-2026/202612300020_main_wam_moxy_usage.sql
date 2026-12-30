-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, "Pemakaian Moxy" (owner, 30 Dec 2026): how much Tanya Moxy is used and roughly what it costs, for Admin WAM
-- 2026, Verifikasi AI. One row per question that reached Moxy:
--   mw_moxy_usage            when, whether it was answered, the model and its tokens. Never the question, the answer or
--                            the person: `asker` is a keyed hash made on the server, only good for counting people.
--   mw_moxy_usage_summary()  the numbers per day (WIB) and per model that the card shows.
-- Counting starts when this has run and the code is live; earlier questions were never recorded.
-- Not a test result: "Reset hasil uji" leaves it alone, because the provider bills test questions too.
-- Order against the deploy: before or after. Without it Moxy answers as before and the card says it waits.
-- Safe to run again.
-- ROLLBACK (by hand; the counts are lost): drop function public.mw_moxy_usage_summary(integer);
--   drop table public.mw_moxy_usage;
begin;

create table if not exists public.mw_moxy_usage (
  id bigint generated always as identity primary key,
  asked_at timestamptz not null default now(),
  asker text not null check (asker ~ '^[0-9a-f]{64}$'),
  answered boolean not null,
  -- The model that spent the tokens; null when no model was reached.
  model text check (char_length(model) between 1 and 200),
  -- Input at the full price, input read from and written to the provider's cache, and output (thinking included).
  input_tokens integer not null default 0 check (input_tokens >= 0),
  cache_read_tokens integer not null default 0 check (cache_read_tokens >= 0),
  cache_write_tokens integer not null default 0 check (cache_write_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0)
);
create index if not exists mw_moxy_usage_asked_idx on public.mw_moxy_usage (asked_at);
alter table public.mw_moxy_usage enable row level security;
revoke all on public.mw_moxy_usage from public, anon, authenticated;
grant select, insert, update, delete on public.mw_moxy_usage to service_role;

-- The last p_days days in WIB, today included, newest first; days without a question are left out.
create or replace function public.mw_moxy_usage_summary(p_days integer default 30)
returns jsonb language sql stable set search_path = public, pg_temp as $$
  with picked as (
    select (asked_at at time zone 'Asia/Jakarta')::date as day, asker, answered, model,
      input_tokens, cache_read_tokens, cache_write_tokens, output_tokens
    from public.mw_moxy_usage
    where asked_at >= (((now() at time zone 'Asia/Jakarta')::date - (greatest(p_days, 1) - 1))::timestamp at time zone 'Asia/Jakarta')
  ), per_model as (
    select day, model, sum(input_tokens) as input, sum(cache_read_tokens) as cache_read,
      sum(cache_write_tokens) as cache_write, sum(output_tokens) as output
    from picked where model is not null group by day, model
  ), per_day as (
    select day, count(*) as questions, count(distinct asker) as people, count(*) filter (where not answered) as failed
    from picked group by day
  )
  select jsonb_build_object(
    'people', (select count(distinct asker) from picked),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day', d.day, 'questions', d.questions, 'people', d.people, 'failed', d.failed,
        'models', coalesce((
          select jsonb_agg(jsonb_build_object('model', m.model, 'input', m.input, 'cacheRead', m.cache_read,
            'cacheWrite', m.cache_write, 'output', m.output) order by m.model)
          from per_model m where m.day = d.day), '[]'::jsonb)
      ) order by d.day desc) from per_day d), '[]'::jsonb)
  )
$$;
revoke all on function public.mw_moxy_usage_summary(integer) from public, anon, authenticated;
grant execute on function public.mw_moxy_usage_summary(integer) to service_role;

commit;
