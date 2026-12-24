-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, Meja Award Night (owner's decision, 24 Dec 2026): round tables of 4 to 5 guests at Award Night, the
-- BOD at the tables in front of the stage, each kelompok at tables next to each other. Each guest sees their table
-- and seat in Detail sesi (like the train seat map); Admin WAM 2026 edits the plan or deals it again.
--   mw_award_tables   one row per table: its number (1 to 40), a short label, and its zone (depan = the row nearest
--                     the stage, umum = the rest), with a sort for the floor plan.
--   mw_award_seats    one row per guest: their table and seat (1 to 8, one guest per seat).
--   mw_award_replace  replaces the whole plan in one transaction ("Bagikan otomatis" in Admin WAM 2026).
-- Order against the deploy: either order works; before this runs Detail sesi shows no table and Admin shows
-- "menunggu pembaruan sistem" (src/lib/server/main-wam/meja-award.ts).
-- No personal data here: the plan is dealt from Admin WAM 2026 after it runs.
-- Server only (service role): closed to anon and authenticated.
-- ROLLBACK (by hand): drop function public.mw_award_replace(jsonb, jsonb, uuid);
--   drop table public.mw_award_seats; drop table public.mw_award_tables;
begin;

create table if not exists public.mw_award_tables (
  number integer primary key check (number between 1 and 40),
  label text not null default '' check (char_length(label) <= 40),
  zone text not null default 'umum' check (zone in ('depan', 'umum')),
  sort integer not null default 0
);

create table if not exists public.mw_award_seats (
  employee_id uuid primary key references public.employees (id) on delete cascade,
  table_number integer not null references public.mw_award_tables (number) on update cascade on delete cascade,
  seat integer not null check (seat between 1 and 8),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.employees (id) on delete set null,
  unique (table_number, seat)
);
-- Every foreign key has an index led by it (audit L1); table_number leads the unique index.
create index if not exists mw_award_seats_updated_by on public.mw_award_seats (updated_by);

/*
 * The whole plan at once: p_tables [{"number", "label", "zone", "sort"}], p_seats [{"employeeId", "table", "seat"}].
 * Everything before is removed first, so a guest left out has no table afterwards.
 */
create or replace function public.mw_award_replace(p_tables jsonb, p_seats jsonb, p_by uuid)
returns integer
language plpgsql set search_path = public as $$
declare
  placed integer;
begin
  if jsonb_typeof(coalesce(p_tables, '[]'::jsonb)) <> 'array' or jsonb_typeof(coalesce(p_seats, '[]'::jsonb)) <> 'array' then
    raise exception 'MW_BAD_INPUT' using errcode = 'P0001';
  end if;
  delete from public.mw_award_seats where true;
  delete from public.mw_award_tables where true;
  insert into public.mw_award_tables (number, label, zone, sort)
    select (item ->> 'number')::integer, coalesce(item ->> 'label', ''), coalesce(item ->> 'zone', 'umum'), coalesce((item ->> 'sort')::integer, 0)
    from jsonb_array_elements(coalesce(p_tables, '[]'::jsonb)) as item;
  insert into public.mw_award_seats (employee_id, table_number, seat, updated_at, updated_by)
    select (item ->> 'employeeId')::uuid, (item ->> 'table')::integer, (item ->> 'seat')::integer, now(), p_by
    from jsonb_array_elements(coalesce(p_seats, '[]'::jsonb)) as item;
  get diagnostics placed = row_count;
  return placed;
end $$;

alter table public.mw_award_tables enable row level security;
alter table public.mw_award_seats enable row level security;
revoke all on public.mw_award_tables from public, anon, authenticated;
revoke all on public.mw_award_seats from public, anon, authenticated;
grant select, insert, update, delete on public.mw_award_tables to service_role;
grant select, insert, update, delete on public.mw_award_seats to service_role;
revoke all on function public.mw_award_replace(jsonb, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.mw_award_replace(jsonb, jsonb, uuid) to service_role;

commit;
