-- Ukuran kaos per orang untuk WAM dan Pra WAM: satu baris per karyawan, diisi sendiri lewat kartu Ukuran kaos di Beranda.
-- Daftarnya dikumpulkan di Admin WAM → Ukuran kaos. Ukuran yang sah sama dengan bagan kaos di src/lib/shirt-size.ts.
-- Aman dijalankan dua kali. Membatalkan: drop table if exists public.pw_shirt_sizes;

begin;

create table if not exists public.pw_shirt_sizes (
  employee_id uuid primary key references public.employees (id) on delete cascade,
  size text not null check (size in ('XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL')),
  updated_at timestamptz not null default now()
);

alter table public.pw_shirt_sizes enable row level security;
revoke all on public.pw_shirt_sizes from public, anon, authenticated;
grant select, insert, update, delete on public.pw_shirt_sizes to service_role;

commit;
