-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, cerita tempat (owner, 31 Dec 2026): one row per venue of the agenda: what it is, why it was chosen, what a guest
-- needs to know there, and its photos (keys in R2 with a caption, a credit and their size). Adds one table, changes nothing else.
-- Nobody sees a venue until its `published` is true. The rows are data and are not in this file.
-- Order against the deploy: before or after. Without it Detail sesi and Sekitar hotel are as they were.
-- Safe to run again.
-- ROLLBACK (by hand; the texts are lost, the photos stay in storage): drop table public.mw_venues;
begin;

create table if not exists public.mw_venues (
  id text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  name text not null check (char_length(name) between 1 and 80),
  address text,
  -- The pin in Sekitar hotel: an id of mw_map_places, 'hotel', 'stasiun-malang' or 'stasiun-tugu'.
  map_place_id text,
  -- The names panitia type as a session's place.
  aliases text[] not null default '{}',
  about text not null,
  reason text not null,
  facts jsonb not null default '[]' check (jsonb_typeof(facts) = 'array'),
  photos jsonb not null default '[]' check (jsonb_typeof(photos) = 'array'),
  sort integer not null default 0,
  published boolean not null default false,
  updated_at timestamptz not null default now()
);
-- The hotel's own page (owner, 31 Dec 2026): groups of rows (rooms, places to eat, facilities, rides). Apart, so a database that already has the table gets it too.
alter table public.mw_venues add column if not exists sections jsonb not null default '[]' check (jsonb_typeof(sections) = 'array');
alter table public.mw_venues enable row level security;
revoke all on public.mw_venues from public, anon, authenticated;
grant select, insert, update, delete on public.mw_venues to service_role;

commit;

notify pgrst, 'reload schema';
