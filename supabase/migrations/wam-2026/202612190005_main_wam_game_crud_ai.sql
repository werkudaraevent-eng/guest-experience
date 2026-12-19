-- LOCAL REVIEW ONLY — pemilik yang menjalankan di Supabase SQL Editor.
-- WAM 2026: Kategori spot Guess the Spot (Lokasi / Meme / Foto Teman / Lainnya),
-- foto Wahana JTP1, konfigurasi System Prompt Verifikasi AI, dan checklist Kru Intern.

alter table public.mw_gts_spots
  add column if not exists category text not null default 'lokasi';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'mw_gts_spots_category_check'
  ) then
    alter table public.mw_gts_spots
      add constraint mw_gts_spots_category_check
      check (category in ('lokasi', 'meme', 'teman', 'lainnya'));
  end if;
end $$;

alter table public.mw_wahana_rides
  add column if not exists image_key text;

create table if not exists public.mw_ai_prompts (
  task_key text primary key check (task_key in ('misi_foto', 'night_bingo', 'wahana_jtp1')),
  enabled boolean not null default true,
  system_prompt text not null,
  auto_pass_pct integer not null default 85 check (auto_pass_pct between 50 and 100),
  review_pct integer not null default 50 check (review_pct between 0 and 99),
  updated_at timestamptz not null default now(),
  updated_by text
);

create table if not exists public.mw_intern_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  assignee text not null default 'Kru Intern',
  day_label text not null default 'Hari 1',
  done boolean not null default false,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.mw_ai_prompts enable row level security;
alter table public.mw_intern_tasks enable row level security;

revoke all on public.mw_ai_prompts from public, anon, authenticated;
revoke all on public.mw_intern_tasks from public, anon, authenticated;

grant select, insert, update, delete on public.mw_ai_prompts to service_role;
grant select, insert, update, delete on public.mw_intern_tasks to service_role;
