-- LOCAL REVIEW ONLY. Run by the owner in the Supabase SQL Editor, after 202612060003.
--
-- TV Announcement: the "Foto acara" template (8 Dec 2026). A new kind of row, 'foto_acara': it plays the photos an event's
-- upload links sent to the TV, newest first, one picture each, for the row's own seconds. It keeps no data of its own (the
-- photos are the gallery's, see journey/202612080004); only the row in the playlist.
--
-- Until this runs the row cannot be added, and Admin TV says it waits for this migration.
--
-- ROLLBACK (only while no row is 'foto_acara'):
--   begin;
--   alter table public.pw_tv_items drop constraint pw_tv_items_kind_check;
--   alter table public.pw_tv_items add constraint pw_tv_items_kind_check
--     check (kind in ('kalender_hari', 'kalender_minggu', 'timeline', 'pengumuman', 'sambutan', 'tamu', 'ultah', 'foto_meeting', 'peringkat', 'teks', 'video', 'gambar'));
--   commit;

begin;

alter table public.pw_tv_items drop constraint pw_tv_items_kind_check;
alter table public.pw_tv_items add constraint pw_tv_items_kind_check
  check (kind in ('kalender_hari', 'kalender_minggu', 'timeline', 'pengumuman', 'sambutan', 'tamu', 'ultah', 'foto_meeting', 'foto_acara', 'peringkat', 'teks', 'video', 'gambar'));

commit;
