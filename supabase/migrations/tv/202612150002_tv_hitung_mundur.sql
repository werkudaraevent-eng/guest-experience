-- LOCAL REVIEW ONLY. Run by the owner in the Supabase SQL Editor, after 202612080007.
--
-- TV Announcement: the "Hitung mundur" row (15 Dec 2026). A new kind of row, 'hitung_mundur': a countdown to a meeting or an event.
-- Its title is the name of what is counted to, its body an optional note, and pw_tv_items.extra keeps the rest
-- (migration 202611100012): {"at": the target as one ISO instant, "pin": true when it stays in a corner above every item, "corner": which one}.
-- No new column. The row hides itself ten minutes after "at".
--
-- ROLLBACK (only while no row is 'hitung_mundur'):
--   begin;
--   alter table public.pw_tv_items drop constraint pw_tv_items_kind_check;
--   alter table public.pw_tv_items add constraint pw_tv_items_kind_check
--     check (kind in ('kalender_hari', 'kalender_minggu', 'timeline', 'pengumuman', 'sambutan', 'tamu', 'ultah', 'foto_meeting', 'foto_acara', 'ultah_karyawan', 'peringkat', 'teks', 'video', 'gambar'));
--   commit;

begin;

alter table public.pw_tv_items drop constraint pw_tv_items_kind_check;
alter table public.pw_tv_items add constraint pw_tv_items_kind_check
  check (kind in ('kalender_hari', 'kalender_minggu', 'timeline', 'pengumuman', 'sambutan', 'tamu', 'ultah', 'foto_meeting', 'foto_acara', 'ultah_karyawan', 'peringkat', 'hitung_mundur', 'teks', 'video', 'gambar'));

commit;
