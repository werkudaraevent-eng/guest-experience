-- Kunci skor Klasemen dan layar TV Award Night (diminta pemilik 27 Des 2026).
-- Aplikasi tetap berjalan sebelum berkas ini dijalankan: Klasemen dihitung langsung seperti semula, dan
-- kartunya di Admin menunggu. Aman dijalankan ulang. Tidak mengubah data yang sudah ada.
--   1. scores_snapshot: skor semua kelompok pada saat dikunci. Selama scores_locked_at terisi, Klasemen di
--      semua layar membaca ini, jadi misi atau foto yang masuk belakangan tidak mengubah peringkat.
--   2. scores_locked_by: nama admin yang mengunci.
--   3. screen: yang sedang tampil di layar TV Award Night.
begin;

alter table public.mw_award_night_state add column if not exists scores_snapshot jsonb;
alter table public.mw_award_night_state add column if not exists scores_locked_by text;
alter table public.mw_award_night_state add column if not exists screen text not null default 'kosong';

alter table public.mw_award_night_state drop constraint if exists mw_award_night_state_lock_check;
alter table public.mw_award_night_state add constraint mw_award_night_state_lock_check
  check (scores_locked_at is null or scores_snapshot is not null);

commit;
