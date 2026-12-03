-- LOCAL REVIEW ONLY. Run by the owner in the Supabase SQL Editor, after 202612050001.
--
-- TV Announcement: WLM's race on the TV (2 Dec 2026, asked by the owner). A new kind of row,
-- 'peringkat': the podium of this month's first three, everyone below it in a list that goes by
-- slowly, and last month's champion, with profile photos, in WLM's own look. It reads WLM's points,
-- so it keeps no data of its own: only the row in the playlist.
--
-- Until this runs the row cannot be added, and Admin TV says it waits for this migration.
--
-- ROLLBACK (only while no row is 'peringkat'):
--   begin;
--   alter table public.pw_tv_items drop constraint pw_tv_items_kind_check;
--   alter table public.pw_tv_items add constraint pw_tv_items_kind_check
--     check (kind in ('kalender_hari', 'kalender_minggu', 'timeline', 'pengumuman', 'sambutan', 'tamu', 'ultah', 'foto_meeting', 'teks', 'video', 'gambar'));
--   commit;

begin;

alter table public.pw_tv_items drop constraint pw_tv_items_kind_check;
alter table public.pw_tv_items add constraint pw_tv_items_kind_check
  check (kind in ('kalender_hari', 'kalender_minggu', 'timeline', 'pengumuman', 'sambutan', 'tamu', 'ultah', 'foto_meeting', 'peringkat', 'teks', 'video', 'gambar'));

commit;
