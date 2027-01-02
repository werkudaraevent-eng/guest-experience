-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, "Titik kumpul" (owner, 2 Jan 2027): panitia turns a gathering point on in Monitoring; while it is on, a
-- participant's phone that opens the app or changes menu says whether it is there.
--   mw_gather_points   the places panitia saved (name, coordinates, radius).
--   mw_gather_runs     one time a place was turned on, for a session of the rundown when panitia chose one; at most one is
--                      open. They stay: the history per person is read from them. removed_at: a trial, left out of it.
--   mw_gather_people   per run and person: how they stand. NEVER the phone's coordinates, only the rounded distance to the
--                      point and the name of a known place nearby.
--   mw_gather_ping()   saves one answer in one statement; an arrival is never undone by a later reading.
-- Order against the deploy: either. The code without it hides the participants' part and tells panitia it waits.
-- Safe to run again.
-- ROLLBACK (by hand; the lists are lost): drop function public.mw_gather_ping(uuid, uuid, text, integer, text);
--   drop table public.mw_gather_people, public.mw_gather_runs, public.mw_gather_points;
begin;

create table if not exists public.mw_gather_points (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  radius_m integer not null check (radius_m between 50 and 1000),
  removed_at timestamptz,
  created_by uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.mw_gather_runs (
  id uuid primary key default gen_random_uuid(),
  point_id uuid not null references public.mw_gather_points (id) on delete cascade,
  opened_at timestamptz not null default now(),
  closes_at timestamptz not null,
  closed_at timestamptz,
  opened_by uuid references public.employees (id) on delete set null,
  check (closes_at > opened_at)
);
create index if not exists mw_gather_runs_point on public.mw_gather_runs (point_id);
-- Added the same day (owner, 18.02 WIB); on their own so the file also completes a database that ran its first version.
alter table public.mw_gather_runs add column if not exists session_id uuid references public.mw_sessions (id) on delete set null;
alter table public.mw_gather_runs add column if not exists removed_at timestamptz;
create index if not exists mw_gather_runs_session on public.mw_gather_runs (session_id);
-- At most one open run.
create unique index if not exists mw_gather_runs_one_open on public.mw_gather_runs ((true)) where closed_at is null;

create table if not exists public.mw_gather_people (
  run_id uuid not null references public.mw_gather_runs (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  state text not null check (state in ('sampai', 'jauh', 'kasar', 'izin', 'ditolak', 'gagal')),
  arrived_at timestamptz,
  method text check (method in ('lokasi', 'manual')),
  recorded_by uuid references public.employees (id) on delete set null,
  distance_m integer check (distance_m >= 0),
  near text check (char_length(near) <= 120),
  seen_at timestamptz not null default now(),
  primary key (run_id, employee_id),
  check ((state = 'sampai') = (arrived_at is not null) and (arrived_at is null) = (method is null))
);
create index if not exists mw_gather_people_employee on public.mw_gather_people (employee_id);

-- Answers the person's state afterwards, or 'tutup' when the run is no longer open.
create or replace function public.mw_gather_ping(p_run uuid, p_employee uuid, p_state text, p_distance integer default null, p_near text default null)
returns text language plpgsql set search_path = public, pg_temp as $$
declare v_state text;
begin
  if not exists (select 1 from mw_gather_runs where id = p_run and closed_at is null and closes_at > now()) then
    return 'tutup';
  end if;
  insert into mw_gather_people as p (run_id, employee_id, state, arrived_at, method, distance_m, near, seen_at)
  values (p_run, p_employee, p_state, case when p_state = 'sampai' then now() end, case when p_state = 'sampai' then 'lokasi' end,
    case when p_state = 'jauh' then p_distance end, case when p_state = 'jauh' then p_near end, now())
  on conflict (run_id, employee_id) do update
    set state = excluded.state, arrived_at = excluded.arrived_at, method = excluded.method, recorded_by = null,
      distance_m = excluded.distance_m, near = excluded.near, seen_at = excluded.seen_at
    -- Arrived stays arrived; a last known place is worth more than "could not read".
    where p.arrived_at is null and (excluded.state in ('sampai', 'jauh') or p.state <> 'jauh');
  select state into v_state from mw_gather_people where run_id = p_run and employee_id = p_employee;
  return v_state;
end $$;

alter table public.mw_gather_points enable row level security;
alter table public.mw_gather_runs enable row level security;
alter table public.mw_gather_people enable row level security;
revoke all on public.mw_gather_points, public.mw_gather_runs, public.mw_gather_people from public, anon, authenticated;
grant all on public.mw_gather_points, public.mw_gather_runs, public.mw_gather_people to service_role;
revoke all on function public.mw_gather_ping(uuid, uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.mw_gather_ping(uuid, uuid, text, integer, text) to service_role;

commit;
