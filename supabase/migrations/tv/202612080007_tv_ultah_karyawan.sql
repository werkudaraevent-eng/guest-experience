-- LOCAL REVIEW ONLY. Run by the owner in the Supabase SQL Editor, after 202612080003.
--
-- TV Announcement: the "Ulang tahun karyawan" template (8 Dec 2026). A new kind of row, 'ultah_karyawan': it plays a birthday card
-- for each employee born today (Data karyawan, Tanggal lahir, karyawan/202612080006). It keeps no data of its own, only the row.
--
-- ROLLBACK (only while no row is 'ultah_karyawan'):
--   begin;
--   alter table public.pw_tv_items drop constraint pw_tv_items_kind_check;
--   alter table public.pw_tv_items add constraint pw_tv_items_kind_check
--     check (kind in ('kalender_hari', 'kalender_minggu', 'timeline', 'pengumuman', 'sambutan', 'tamu', 'ultah', 'foto_meeting', 'foto_acara', 'peringkat', 'teks', 'video', 'gambar'));
--   commit;

begin;

alter table public.pw_tv_items drop constraint pw_tv_items_kind_check;
alter table public.pw_tv_items add constraint pw_tv_items_kind_check
  check (kind in ('kalender_hari', 'kalender_minggu', 'timeline', 'pengumuman', 'sambutan', 'tamu', 'ultah', 'foto_meeting', 'foto_acara', 'ultah_karyawan', 'peringkat', 'teks', 'video', 'gambar'));

commit;
