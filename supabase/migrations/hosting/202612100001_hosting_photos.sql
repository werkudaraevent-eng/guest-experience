-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Journey Hosting, photos of a visit (10 Dec 2026): the photographer or the team on the day upload from a phone through one
-- link per visit, /up/<code> (no sign-in; the code is the secret: name stem, ddmm, eight random characters), straight to storage (R2), up to 25 MB a photo and 500 a visit. The
-- visit's owner and HR/GA see them in the app and Admin Hosting, download the originals, and put any on the lobby TV
-- ("Foto acara" on the TV board). The link can send every photo to the TV as it arrives, and can be switched off.
-- Runs after 202612080009_hosting.sql.
--
-- ROLLBACK (by hand; the files stay in storage under hosting/<visit>/photos/):
--   drop table if exists public.hosting_photos;
--   drop table if exists public.hosting_photo_links;
begin;

create table if not exists public.hosting_photo_links (
  visit_id uuid primary key references public.hosting_visits(id) on delete cascade,
  token text not null unique check (token ~ '^[a-z]{2,6}[0-9]{4}-[a-hj-km-np-z2-9]{8}$'),
  active boolean not null default true,
  -- true: every photo from the link goes on the lobby TV as it arrives, with no review.
  to_tv boolean not null default false,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.hosting_photos (
  id uuid primary key,
  visit_id uuid not null references public.hosting_visits(id) on delete cascade,
  status text not null check (status in ('uploading', 'ready')),
  original_key text not null,
  original_kind text not null check (original_kind in ('jpeg', 'png', 'webp', 'heic')),
  original_bytes integer not null check (original_bytes > 0),
  large_key text not null,
  large_bytes integer not null check (large_bytes > 0),
  thumb_key text not null,
  thumb_bytes integer not null check (thumb_bytes > 0),
  width integer,
  height integer,
  on_tv boolean not null default false,
  tv_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hosting_photos_visit on public.hosting_photos (visit_id, created_at);
create index if not exists hosting_photos_tv on public.hosting_photos (tv_at desc) where on_tv;

alter table public.hosting_photo_links enable row level security;
alter table public.hosting_photos enable row level security;
revoke all on public.hosting_photo_links, public.hosting_photos from public, anon, authenticated;
grant select, insert, update, delete on public.hosting_photo_links, public.hosting_photos to service_role;

commit;

notify pgrst, 'reload schema';
