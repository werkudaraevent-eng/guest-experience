-- LOCAL REVIEW ONLY — pemilik yang menjalankan di Supabase SQL Editor.
-- WAM 2026: Peran Intern, jadwal tugas intern, isian jejak karbon, dan preferensi Wrapped.

alter table public.pw_event_staff
  add column if not exists staff_role text not null default 'panitia' check (staff_role in ('panitia', 'intern'));

create table if not exists public.mw_intern_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  session_id uuid references public.mw_sessions(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  place text,
  assignee_id uuid references public.employees(id) on delete set null,
  note text,
  done_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mw_intern_tasks_session_idx on public.mw_intern_tasks (session_id);
create index if not exists mw_intern_tasks_assignee_idx on public.mw_intern_tasks (assignee_id);

create table if not exists public.mw_carbon_entries (
  employee_id uuid primary key references public.employees(id) on delete cascade,
  travel_mode text not null default 'rombongan' check (travel_mode in ('rombongan', 'mobil', 'motor', 'kereta', 'lainnya')),
  distance_km numeric(7,1),
  round_trip boolean not null default true,
  bottles integer not null default 0 check (bottles between 0 and 50),
  laptop_hours numeric(5,1) not null default 0 check (laptop_hours between 0 and 72),
  phone_charges integer not null default 0 check (phone_charges between 0 and 20),
  filled_by uuid references public.employees(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists mw_carbon_entries_filled_by_idx on public.mw_carbon_entries (filled_by);

create table if not exists public.mw_wrapped_prefs (
  employee_id uuid primary key references public.employees(id) on delete cascade,
  opt_in boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.mw_intern_tasks enable row level security;
alter table public.mw_carbon_entries enable row level security;
alter table public.mw_wrapped_prefs enable row level security;

revoke all on public.mw_intern_tasks from public, anon, authenticated;
revoke all on public.mw_carbon_entries from public, anon, authenticated;
revoke all on public.mw_wrapped_prefs from public, anon, authenticated;
grant select, insert, update, delete on public.mw_intern_tasks to service_role;
grant select, insert, update, delete on public.mw_carbon_entries to service_role;
grant select, insert, update, delete on public.mw_wrapped_prefs to service_role;
