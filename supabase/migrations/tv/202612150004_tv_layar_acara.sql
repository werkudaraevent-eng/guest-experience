-- Layar acara (15 Des 2026): one event screen (/screen/<alamat>) with scenes in rundown order (video, gambar, QR, Wall/galeri,
-- teks) and the one that is live, chosen from Admin TV > Layar acara. Files (a video, or several pictures that turn by
-- themselves) sit in storage under tv/acara/.
begin;
create table if not exists public.tv_event_screens (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$'),
  title text not null check (char_length(title) between 1 and 80),
  live_scene uuid,
  auto boolean not null default false,
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table if not exists public.tv_event_scenes (
  id uuid primary key default gen_random_uuid(),
  screen_id uuid not null references public.tv_event_screens(id) on delete cascade,
  kind text not null check (kind in ('video', 'image', 'qr', 'album', 'text')),
  title text not null check (char_length(title) between 1 and 80),
  source text not null default '' check (char_length(source) <= 300),
  caption text not null default '' check (char_length(caption) <= 200),
  seconds integer not null default 15 check (seconds between 3 and 600),
  loop boolean not null default true,
  sort integer not null default 0,
  status text not null default 'ready' check (status in ('ready', 'uploading')),
  created_at timestamptz not null default now()
);
create index if not exists tv_event_scenes_screen on public.tv_event_scenes (screen_id, sort);
-- A scene's files (15 Des 2026): one video, or several pictures that turn by themselves (a slideshow).
create table if not exists public.tv_event_scene_files (
  id uuid primary key default gen_random_uuid(),
  scene_id uuid not null references public.tv_event_scenes(id) on delete cascade,
  key text not null,
  mime text not null,
  size integer not null check (size > 0),
  sort integer not null default 0,
  status text not null default 'uploading' check (status in ('ready', 'uploading')),
  created_at timestamptz not null default now()
);
create index if not exists tv_event_scene_files_scene on public.tv_event_scene_files (scene_id, sort);
alter table public.tv_event_screens enable row level security;
alter table public.tv_event_scenes enable row level security;
alter table public.tv_event_scene_files enable row level security;
revoke all on public.tv_event_screens, public.tv_event_scenes, public.tv_event_scene_files from public, anon, authenticated;
grant select, insert, update, delete on public.tv_event_screens, public.tv_event_scenes, public.tv_event_scene_files to service_role;
commit;
notify pgrst, 'reload schema';
