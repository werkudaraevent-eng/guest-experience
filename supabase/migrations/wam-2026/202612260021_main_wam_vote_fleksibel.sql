-- Vote umum dan Karaoke Battle yang bisa diatur (diminta pemilik 26 Des 2026): bobot juri BOD dan
-- peserta, kriteria berikut persennya, dan vote yang menilai satu pilihan bergiliran.
-- Hanya menambah kolom. Sesi vote dan penilaian yang sudah ada tetap dihitung seperti sebelumnya,
-- dan aplikasi tetap berjalan sebelum berkas ini dijalankan (pengaturan barunya saja yang menunggu).
-- Aman dijalankan ulang.

-- Pengaturan tiap sesi vote: {"turns":false,"criteria":{"list":[...],"even":true},"bodWeight":60}
alter table public.mw_vote_sessions add column if not exists settings jsonb not null default '{}'::jsonb;

-- Vote bergiliran: pilihan yang sedang dinilai sekarang (kosong = belum ada atau dijeda).
alter table public.mw_vote_sessions add column if not exists active_option_id uuid references public.mw_vote_options(id) on delete set null;
create index if not exists mw_vote_sessions_active_idx on public.mw_vote_sessions (active_option_id);

-- Nilai per kriteria: {"k1":4,"k2":5}. Kolom score tetap terisi rata-rata yang dibulatkan.
alter table public.mw_vote_ballots add column if not exists marks jsonb;

-- Kriteria Karaoke Battle: nama, persen, dan yang dipakai dari tiga kolom nilainya.
alter table public.mw_karaoke_state add column if not exists criteria jsonb;

-- Kolom baru langsung dikenali API.
notify pgrst, 'reload schema';
