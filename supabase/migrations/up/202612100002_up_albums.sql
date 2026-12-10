-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Unggah foto (/up), 10 Dec 2026: one place for every photo upload from the field. An album has a short address set in the
-- admin (/up/ctl), is open to anyone holding the address or asks for a PIN, and either takes photos only or photos with a
-- wish (Wishing Corner, with its live Wishing Wall at /up/<album>/wall). Every item can go to the lobby TV ("Foto acara"),
-- with the album's small signature in the corner of the photo. The organisers hide an item at once from the admin (/admin/up).
-- Seeds the Christmas Tree Lighting album (/up/ctl) for 11 Dec 2026.
--
-- ROLLBACK (by hand; the files stay in storage under up/<album>/):
--   drop table if exists public.up_items;
--   drop table if exists public.up_albums;
begin;

create table if not exists public.up_albums (
  id uuid primary key default gen_random_uuid(),
  -- The address after /up/: lowercase letters, digits and dashes, 2 to 32 characters.
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$'),
  title text not null check (char_length(title) between 1 and 80),
  tagline text not null default '' check (char_length(tagline) <= 80),
  -- photo: photos only. wish: a wish with an optional photo (Wishing Corner and Wishing Wall).
  mode text not null default 'wish' check (mode in ('photo', 'wish')),
  -- false: the address answers "closed" and takes nothing.
  active boolean not null default true,
  -- null: open to anyone with the address. Otherwise a hash of the PIN the page asks for.
  pin_hash text,
  -- true: every photo goes on the lobby TV as it arrives.
  to_tv boolean not null default false,
  -- The small signature in the corner of the album's photos on the TV; empty title: none.
  sign_title text not null default '' check (char_length(sign_title) <= 40),
  sign_line text not null default '' check (char_length(sign_line) <= 40),
  -- choice: the sender chooses to show their name. always / never: the album decides.
  names text not null default 'choice' check (names in ('choice', 'always', 'never')),
  max_items integer not null default 2000 check (max_items between 1 and 5000),
  closes_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.up_items (
  id uuid primary key,
  album_id uuid not null references public.up_albums(id) on delete cascade,
  status text not null check (status in ('uploading', 'ready')),
  -- Hidden by the organisers: off the wall and the TV at once, kept for the record.
  hidden boolean not null default false,
  name text not null default '' check (char_length(name) <= 40),
  show_name boolean not null default true,
  message text not null default '' check (char_length(message) <= 140),
  -- The photo, when there is one: the original, a display size and a thumbnail, all in R2.
  original_key text,
  original_kind text check (original_kind in ('jpeg', 'png', 'webp', 'heic')),
  original_bytes integer check (original_bytes > 0),
  large_key text,
  large_bytes integer check (large_bytes > 0),
  thumb_key text,
  thumb_bytes integer check (thumb_bytes > 0),
  width integer,
  height integer,
  on_tv boolean not null default false,
  tv_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((original_key is null) = (large_key is null) and (large_key is null) = (thumb_key is null)),
  check (original_key is not null or char_length(message) > 0)
);
create index if not exists up_items_album on public.up_items (album_id, created_at desc);
create index if not exists up_items_tv on public.up_items (tv_at desc) where on_tv;

alter table public.up_albums enable row level security;
alter table public.up_items enable row level security;
revoke all on public.up_albums, public.up_items from public, anon, authenticated;
grant select, insert, update, delete on public.up_albums, public.up_items to service_role;

-- Christmas Tree Lighting, 11 Dec 2026: open to everyone at /up/ctl, wishes with a photo, photos straight to the TV.
insert into public.up_albums (slug, title, tagline, mode, to_tv, sign_title, sign_line, names)
values ('ctl', 'A Thousand Wishes', 'One Christmas, One Light', 'wish', true, 'A Thousand Wishes', 'Christmas Tree Lighting 2026', 'choice')
on conflict (slug) do nothing;

commit;
notify pgrst, 'reload schema';
