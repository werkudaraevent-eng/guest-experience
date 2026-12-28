-- Pilihan menu makan di kereta (diminta pemilik 28 Des 2026): foto di tiap pilihan, dan pilihan yang
-- hanya untuk orang yang punya kursi di satu perjalanan. Pilihan yang sudah ada tidak berubah, dan
-- aplikasi tetap berjalan sebelum berkas ini dijalankan. Aman dijalankan ulang.
--   1. mw_choice_options.image: alamat foto di aplikasi (/wam/...), kosong = tanpa foto. Atur kuota
--      (mw_choice_edit) tidak menyentuhnya, jadi fotonya tetap ada sesudah kuota atau nama diubah.
--   2. mw_choices.trip_id: untuk audience 'peserta', hanya yang punya kursi di perjalanan itu
--      (mw_trip_seats, dibaca saat itu juga, jadi mengikuti perubahan kursi). Kosong = semua anggota
--      kelompok. Siapa yang boleh menjawab diperiksa server aplikasi, seperti 'peserta' lainnya.
begin;

alter table public.mw_choice_options add column if not exists image text not null default ''
  check (image = '' or (image ~ '^/wam/[a-z0-9/_-]+\.(webp|jpg|png)$' and char_length(image) <= 200));
alter table public.mw_choices add column if not exists trip_id uuid references public.mw_trips (id) on delete set null;
create index if not exists mw_choices_trip on public.mw_choices (trip_id) where trip_id is not null;

commit;

-- Kolom baru langsung dikenali API.
notify pgrst, 'reload schema';
