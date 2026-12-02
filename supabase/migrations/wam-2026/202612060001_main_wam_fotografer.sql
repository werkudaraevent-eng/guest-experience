-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, photographer gallery (docs/main-wam/KONTRAK.md, keputusan 43; owner's ask 26 Nov / 2 Dec 2026):
-- photographers from outside the company upload through a private link (no WAM account) and their photos show in the
-- app's Galeri, tab "Fotografer". Kept in their own tables, apart from participants' photos (mw_photos): they never
-- appear in the Momen stack, the Mozaik, mission detection, or Fotoku/Ditandai.
--   mw_photographers          a photographer: name, studio, the link's SHA-256 hash (the link itself is never kept),
--                             when it expires or was revoked, who made it.
--   mw_photographer_albums    one album per photographer per place: "umum", "hari:YYYY-MM-DD" or "sesi:<uuid>"; hidden_at hides
--                             it from the app, deleted_at removes it (soft).
--   mw_photographer_photos    three R2 keys per photo (2560 px, 640 px, 320 px; the original is not stored), size, width, height,
--                             the capture time (EXIF), hidden_at / deleted_at. The id is derived by the server from the
--                             photographer and the file's client id, so a repeated upload lands on the same row.
--   mw_photographer_album_stats()   photos and hidden photos per album and the newest visible photo (the cover), in one query.
-- Server only (service role): RLS on, nothing for public, anon or authenticated; the app checks access in code like the other
-- Main WAM APIs. Needs 202611200001 (mw_sessions). Until it runs, the portal says "Tautan tidak berlaku" and the Galeri tab
-- says "menunggu pembaruan sistem" (the code degrades calmly).
-- ROLLBACK (by hand): drop function public.mw_photographer_album_stats(); drop table public.mw_photographer_photos;
--   drop table public.mw_photographer_albums; drop table public.mw_photographers;
begin;

create table public.mw_photographers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  studio text check (studio is null or char_length(btrim(studio)) between 1 and 80),
  -- SHA-256 (hex) of the link's secret; the secret is shown to the admin once, when it is made.
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  -- The last characters of the link, so the admin can tell links apart (never enough to use it).
  token_hint text not null check (char_length(token_hint) between 1 and 8),
  token_made_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by text not null default '' check (char_length(created_by) <= 120),
  last_upload_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index mw_photographers_token on public.mw_photographers (token_hash);

create table public.mw_photographer_albums (
  id uuid primary key default gen_random_uuid(),
  photographer_id uuid not null references public.mw_photographers (id) on delete cascade,
  key text not null check (key = 'umum' or key ~ '^hari:\d{4}-\d{2}-\d{2}$' or key ~ '^sesi:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  kind text not null check (kind in ('umum', 'hari', 'sesi')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  -- The WIB day the album sits under in the app (null for "umum"), and the instant it sorts by (session start, or the day's start).
  day date,
  sort_at timestamptz,
  session_id uuid references public.mw_sessions (id) on delete set null,
  hidden_at timestamptz,
  hidden_by text check (hidden_by is null or char_length(hidden_by) <= 120),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint mw_photographer_albums_key_kind check (
    (kind = 'umum' and key = 'umum' and day is null)
    or (kind = 'hari' and key like 'hari:%' and day is not null)
    or (kind = 'sesi' and key like 'sesi:%' and day is not null)
  ),
  constraint mw_photographer_albums_unique unique (photographer_id, key)
);
create index mw_photographer_albums_session on public.mw_photographer_albums (session_id) where session_id is not null;

create table public.mw_photographer_photos (
  id uuid primary key,
  photographer_id uuid not null references public.mw_photographers (id) on delete cascade,
  album_id uuid not null references public.mw_photographer_albums (id) on delete cascade,
  -- The browser's id of the file (a hash of its name, size and time): the same file is kept once.
  client_id text not null check (client_id ~ '^[0-9a-f]{16,64}$'),
  big_key text not null check (char_length(big_key) between 1 and 300),
  medium_key text not null check (char_length(medium_key) between 1 and 300),
  thumb_key text not null check (char_length(thumb_key) between 1 and 300),
  size integer not null check (size between 1 and 8388608),
  width integer not null check (width between 1 and 8000),
  height integer not null check (height between 1 and 8000),
  taken_at timestamptz not null,
  created_at timestamptz not null default now(),
  hidden_at timestamptz,
  hidden_by text check (hidden_by is null or char_length(hidden_by) <= 120),
  deleted_at timestamptz,
  deleted_by text check (deleted_by is null or char_length(deleted_by) <= 120),
  constraint mw_photographer_photos_client unique (photographer_id, client_id)
);
-- The album's pages (newest capture first) and the admin's count of what is still there.
create index mw_photographer_photos_album on public.mw_photographer_photos (album_id, taken_at desc, id desc) where deleted_at is null;
create index mw_photographer_photos_recent on public.mw_photographer_photos (photographer_id, created_at desc) where deleted_at is null;

create function public.mw_photographer_album_stats()
returns table (album_id uuid, photos integer, hidden integer, cover_id uuid)
language sql stable
set search_path = public
as $$
  select p.album_id,
    (count(*) filter (where p.hidden_at is null))::integer,
    (count(*) filter (where p.hidden_at is not null))::integer,
    (array_agg(p.id order by p.taken_at desc, p.id desc) filter (where p.hidden_at is null))[1]
  from public.mw_photographer_photos p
  where p.deleted_at is null
  group by p.album_id
$$;

alter table public.mw_photographers enable row level security;
alter table public.mw_photographer_albums enable row level security;
alter table public.mw_photographer_photos enable row level security;
revoke all on public.mw_photographers, public.mw_photographer_albums, public.mw_photographer_photos from public, anon, authenticated;
grant select, insert, update, delete on public.mw_photographers, public.mw_photographer_albums, public.mw_photographer_photos to service_role;
revoke all on function public.mw_photographer_album_stats() from public, anon, authenticated;
grant execute on function public.mw_photographer_album_stats() to service_role;

commit;
