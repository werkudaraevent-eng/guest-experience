-- LOCAL REVIEW ONLY — pemilik yang menjalankan di Supabase SQL Editor.
-- WAM 2026: Momen Timeline (keterangan foto, komentar, dan laporan komentar).

alter table public.mw_photos
  add column if not exists caption text;

create table if not exists public.mw_photo_comments (
  id uuid primary key default gen_random_uuid(),
  photo_id uuid not null references public.mw_photos(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  parent_id uuid references public.mw_photo_comments(id) on delete set null,
  body text not null check (char_length(body) between 1 and 500),
  status text not null default 'tampil' check (status in ('tampil', 'disembunyikan', 'dihapus')),
  hidden_by uuid references public.employees(id) on delete set null,
  hidden_at timestamptz,
  hidden_reason text,
  created_at timestamptz not null default now()
);

create index if not exists mw_photo_comments_photo_idx on public.mw_photo_comments (photo_id, created_at);
create index if not exists mw_photo_comments_employee_idx on public.mw_photo_comments (employee_id);
create index if not exists mw_photo_comments_parent_idx on public.mw_photo_comments (parent_id);

create table if not exists public.mw_photo_comment_reports (
  comment_id uuid not null references public.mw_photo_comments(id) on delete cascade,
  reporter_id uuid not null references public.employees(id) on delete cascade,
  reason text not null check (reason in ('kasar', 'privasi', 'spam', 'lainnya')),
  note text,
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter_id)
);

create index if not exists mw_photo_comment_reports_reporter_idx on public.mw_photo_comment_reports (reporter_id);

alter table public.mw_photo_comments enable row level security;
alter table public.mw_photo_comment_reports enable row level security;

revoke all on public.mw_photo_comments from public, anon, authenticated;
revoke all on public.mw_photo_comment_reports from public, anon, authenticated;
grant select, insert, update, delete on public.mw_photo_comments to service_role;
grant select, insert, update, delete on public.mw_photo_comment_reports to service_role;
