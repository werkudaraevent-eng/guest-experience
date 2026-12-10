-- LOCAL REVIEW ONLY. Apply manually in Supabase SQL Editor.
--
-- TV Announcement: Lirik lagu (10 Dec 2026, for the Christmas event of 11 Dec). One row per song: its title and artist, its
-- audio file in storage (R2, under tv/lirik/), and its lyrics as lines with the second each starts at (null: not yet marked).
-- A blank line is a break between stanzas. The admin keeps the songs in Admin TV → Lirik lagu; the main screen plays them at
-- /tv/lirik/{id}. The playlist gets a new kind of row, 'lirik', whose body is the song's id.
--
-- ROLLBACK (only while no row is 'lirik'; the audio files stay in storage until removed there):
--   begin;
--   alter table public.pw_tv_items drop constraint pw_tv_items_kind_check;
--   alter table public.pw_tv_items add constraint pw_tv_items_kind_check
--     check (kind in ('kalender_hari', 'kalender_minggu', 'timeline', 'pengumuman', 'sambutan', 'tamu', 'ultah', 'foto_meeting', 'foto_acara', 'ultah_karyawan', 'peringkat', 'teks', 'video', 'gambar'));
--   drop table if exists public.tv_songs;
--   commit;

begin;

create table if not exists public.tv_songs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  artist text not null default '' check (char_length(artist) <= 80),
  audio_key text null,
  audio_mime text null check (audio_mime is null or audio_mime in ('audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/wav', 'audio/ogg')),
  audio_bytes integer null check (audio_bytes is null or audio_bytes > 0),
  duration real null check (duration is null or duration > 0),
  lines jsonb not null default '[]'::jsonb check (jsonb_typeof(lines) = 'array' and jsonb_array_length(lines) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((audio_key is null) = (audio_mime is null))
);
create index if not exists tv_songs_updated on public.tv_songs (updated_at desc);

alter table public.tv_songs enable row level security;
revoke all on public.tv_songs from public, anon, authenticated;
grant select, insert, update, delete on public.tv_songs to service_role;

alter table public.pw_tv_items drop constraint pw_tv_items_kind_check;
alter table public.pw_tv_items add constraint pw_tv_items_kind_check
  check (kind in ('kalender_hari', 'kalender_minggu', 'timeline', 'pengumuman', 'sambutan', 'tamu', 'ultah', 'foto_meeting', 'foto_acara', 'ultah_karyawan', 'peringkat', 'teks', 'video', 'gambar', 'lirik'));

commit;
notify pgrst, 'reload schema';
