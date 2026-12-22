-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, Pilihan peserta (FigCraft 21c, 22 Des 2026): a choice that rides on a panitia's Pengumuman.
--   1. mw_choices: one choice per announcement (pw_announcements), "satu" (pick one) or "beberapa"
--      (up to max_picks), with a closing time; closed_at when the panitia close it early.
--   2. mw_choice_options: 2..12 options, each with a label, an optional detail and an optional
--      stock (null = tanpa batas).
--   3. mw_choice_answers: who picked what. One row per picked option; a new answer replaces the
--      person's earlier one.
--   4. mw_choice_answer: saves one answer under a lock on the choice, so two people never take the
--      last place of an option. Only someone the announcement reached (pw_notification_receipts)
--      may answer, and only while it is open.
-- Errors (message; the app maps them, src/lib/server/main-wam/pilihan.ts): CHOICE_GONE (no such
-- choice, or it did not reach this person), CHOICE_CLOSED, CHOICE_COUNT (none, or more than allowed),
-- CHOICE_OPTION (an option of another choice), CHOICE_FULL (detail: the option's id).
-- Server only (service role). Needs 202611040006 (pw_announcements) and 202611030001 (employees).
-- ROLLBACK (by hand): drop function mw_choice_answer(uuid, uuid, uuid[]);
--   drop table mw_choice_answers, mw_choice_options, mw_choices.
begin;

create table if not exists public.mw_choices (
  announcement_id uuid primary key references public.pw_announcements (id) on delete cascade,
  mode text not null check (mode in ('satu', 'beberapa')),
  max_picks integer not null check (max_picks between 1 and 12),
  closes_at timestamptz not null,
  closed_at timestamptz,
  created_by uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now(),
  check (mode = 'beberapa' or max_picks = 1)
);
create index if not exists mw_choices_created on public.mw_choices (created_at desc);
create index if not exists mw_choices_created_by on public.mw_choices (created_by) where created_by is not null;

create table if not exists public.mw_choice_options (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.mw_choices (announcement_id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  detail text not null default '' check (char_length(detail) <= 100),
  -- null = tanpa batas.
  stock integer check (stock is null or stock between 1 and 999),
  sort integer not null default 0
);
create index if not exists mw_choice_options_choice on public.mw_choice_options (announcement_id, sort);
-- One label once per choice ("Ayam" and "ayam" are the same option).
create unique index if not exists mw_choice_options_label on public.mw_choice_options (announcement_id, lower(label));

create table if not exists public.mw_choice_answers (
  announcement_id uuid not null references public.mw_choices (announcement_id) on delete cascade,
  option_id uuid not null references public.mw_choice_options (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (option_id, employee_id)
);
create index if not exists mw_choice_answers_person on public.mw_choice_answers (announcement_id, employee_id);
create index if not exists mw_choice_answers_employee on public.mw_choice_answers (employee_id);

/*
 * One answer: p_options replaces whatever p_employee picked before. The choice's row is locked, so
 * answers to one choice are saved one at a time; each picked option with a stock is locked too and
 * counted without this person's own earlier pick (changing an answer never loses one's own place).
 * Returns the time the answer was saved.
 */
create or replace function public.mw_choice_answer(p_announcement uuid, p_employee uuid, p_options uuid[])
returns timestamptz
language plpgsql set search_path = '' as $$
declare
  c public.mw_choices%rowtype;
  picked uuid[];
  o record;
  taken integer;
  saved timestamptz := now();
begin
  if p_announcement is null or p_employee is null then raise exception 'CHOICE_GONE'; end if;
  select * into c from public.mw_choices where announcement_id = p_announcement for update;
  if not found then raise exception 'CHOICE_GONE'; end if;
  if not exists (
    select 1 from public.pw_notification_receipts where announcement_id = p_announcement and employee_id = p_employee
  ) then
    raise exception 'CHOICE_GONE';
  end if;
  if c.closed_at is not null or now() >= c.closes_at then raise exception 'CHOICE_CLOSED'; end if;
  picked := array(select distinct x from unnest(coalesce(p_options, '{}'::uuid[])) as x where x is not null);
  if cardinality(picked) < 1 or cardinality(picked) > c.max_picks or (c.mode = 'satu' and cardinality(picked) <> 1) then
    raise exception 'CHOICE_COUNT';
  end if;
  if (select count(*) from public.mw_choice_options where announcement_id = p_announcement and id = any (picked)) <> cardinality(picked) then
    raise exception 'CHOICE_OPTION';
  end if;
  for o in
    select id, stock from public.mw_choice_options
    where announcement_id = p_announcement and id = any (picked) and stock is not null
    order by id for update
  loop
    select count(*) into taken from public.mw_choice_answers where option_id = o.id and employee_id <> p_employee;
    if taken >= o.stock then raise exception 'CHOICE_FULL' using detail = o.id::text; end if;
  end loop;
  delete from public.mw_choice_answers where announcement_id = p_announcement and employee_id = p_employee;
  insert into public.mw_choice_answers (announcement_id, option_id, employee_id, created_at)
    select p_announcement, x, p_employee, saved from unnest(picked) as x;
  return saved;
end;
$$;

alter table public.mw_choices enable row level security;
alter table public.mw_choice_options enable row level security;
alter table public.mw_choice_answers enable row level security;
revoke all on public.mw_choices, public.mw_choice_options, public.mw_choice_answers from public, anon, authenticated;
grant select, insert, update, delete on public.mw_choices, public.mw_choice_options, public.mw_choice_answers to service_role;
revoke all on function public.mw_choice_answer(uuid, uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.mw_choice_answer(uuid, uuid, uuid[]) to service_role;

commit;
