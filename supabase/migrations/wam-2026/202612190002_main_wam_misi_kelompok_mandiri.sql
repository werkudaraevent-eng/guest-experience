-- LOCAL REVIEW ONLY — pemilik yang menjalankan di Supabase SQL Editor.
-- WAM 2026: Misi tab Kelompok dan Mandiri serta penyesuaian poin kelompok oleh panitia.

alter table public.mw_missions
  add column if not exists scope text not null default 'kelompok' check (scope in ('kelompok', 'mandiri')),
  add column if not exists theme text;

alter table public.mw_mission_completions
  add column if not exists group_id uuid references public.mw_groups(id) on delete set null;

create index if not exists mw_mission_completions_group_idx on public.mw_mission_completions (group_id);

create table if not exists public.mw_group_point_adjustments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.mw_groups(id) on delete cascade,
  source text not null default 'misi' check (source in ('misi', 'gts', 'bingo', 'karaoke', 'wahana', 'vote', 'lain')),
  points integer not null,
  reason text not null check (char_length(reason) between 2 and 200),
  created_by uuid references public.employees(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists mw_group_point_adjustments_group_idx on public.mw_group_point_adjustments (group_id);
create index if not exists mw_group_point_adjustments_by_idx on public.mw_group_point_adjustments (created_by);

alter table public.mw_group_point_adjustments enable row level security;
revoke all on public.mw_group_point_adjustments from public, anon, authenticated;
grant select, insert, update, delete on public.mw_group_point_adjustments to service_role;
