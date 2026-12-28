-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, Vote menu makan (owner, 28 Dec 2026): each peserta picks a meal for Day 1, Day 2 and Day 4 on one page.
--   1. mw_meal_vote   one row: whether the peserta see it, and until when they can choose. Both change in Admin
--      WAM 2026 → Menu makan. It starts shown; while the app is in mode uji only the penguji are let in.
--   2. mw_meal_picks  one row per person per question ("d1-makanan" → "nasi-campur-ayam"); a new pick replaces it.
-- The menus themselves live in the app (src/lib/main-wam/makan.ts), and the server checks every pick against them.
-- Order against the deploy: either order works; before this runs the vote is not shown anywhere.
-- Safe to run again: nothing already chosen or set is touched.
-- Server only (service role): closed to anon and authenticated.
-- ROLLBACK (by hand, every pick is lost): drop table public.mw_meal_picks; drop table public.mw_meal_vote;
begin;

create table if not exists public.mw_meal_vote (
  id boolean primary key default true check (id),
  active boolean not null default true,
  closes_at timestamptz not null,
  updated_at timestamptz not null default now()
);
insert into public.mw_meal_vote (closes_at) values ('2026-12-31 23:59+07') on conflict (id) do nothing;

create table if not exists public.mw_meal_picks (
  employee_id uuid not null references public.employees (id) on delete cascade,
  question text not null check (question ~ '^[a-z0-9-]{1,40}$'),
  option text not null check (option ~ '^[a-z0-9-]{1,40}$'),
  picked_at timestamptz not null default now(),
  primary key (employee_id, question)
);

alter table public.mw_meal_vote enable row level security;
alter table public.mw_meal_picks enable row level security;
revoke all on public.mw_meal_vote, public.mw_meal_picks from public, anon, authenticated;
grant select, insert, update, delete on public.mw_meal_vote, public.mw_meal_picks to service_role;

commit;

notify pgrst, 'reload schema';

-- The result to look at: tampil = true, tutup = 2026-12-31 23:59.
select active as tampil, to_char(closes_at at time zone 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI') as tutup from public.mw_meal_vote;
