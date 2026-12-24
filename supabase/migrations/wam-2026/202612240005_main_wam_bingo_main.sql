-- LOCAL REVIEW ONLY: pemilik yang menjalankan di Supabase SQL Editor. Aman dijalankan ulang.
-- WAM 2026 Night Bingo tersambung ke data nyata (src/lib/server/main-wam/bingo.ts).
-- Tabel mw_bingo_cells, mw_bingo_submissions dan mw_bingo_settings sudah ada (202612190003).
-- Yang ditambah:
--   1. Satu baris per kelompok, kotak dan percobaan: dua anggota yang mengirim foto kotak yang sama
--      pada saat yang sama tidak membuat dua percobaan bernomor sama (server menjawab 409).
--      Indeks hanya dibuat bila data lama tidak punya duplikat; bila ada, muncul NOTICE dan indeks dilewati.
--   2. Indeks antrean panitia (status, created_at).
-- Tanpa migrasi ini fitur tetap jalan; hanya perlindungan kirim bersamaan yang belum ada.
-- Rollback: drop index if exists public.mw_bingo_submissions_group_cell_attempt_uq;
--           drop index if exists public.mw_bingo_submissions_status_idx;

do $$
begin
  if exists (
    select 1 from public.mw_bingo_submissions
    group by group_id, cell_id, attempt
    having count(*) > 1
  ) then
    raise notice 'mw_bingo_submissions punya percobaan ganda; indeks unik dilewati.';
  else
    create unique index if not exists mw_bingo_submissions_group_cell_attempt_uq
      on public.mw_bingo_submissions (group_id, cell_id, attempt);
  end if;
end $$;

create index if not exists mw_bingo_submissions_status_idx
  on public.mw_bingo_submissions (status, created_at);
