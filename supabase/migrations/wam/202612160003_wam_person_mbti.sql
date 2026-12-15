-- MBTI per orang untuk undangan ITAMxBOD 2026 (denah duduk dan daftar peserta sesi).
-- Hanya tabelnya; isinya (nama dan tipe dari lembar HR) dimuat panitia lewat SQL Editor, tidak disimpan di repo.
-- Aman dijalankan dua kali. Membatalkan: drop table if exists public.pw_person_mbti;

begin;

create table if not exists public.pw_person_mbti (
  employee_id uuid primary key references public.employees (id) on delete cascade,
  mbti text not null check (mbti ~ '^[EI][NS][TF][JP]$'),
  updated_at timestamptz not null default now()
);

alter table public.pw_person_mbti enable row level security;
revoke all on public.pw_person_mbti from public, anon, authenticated;
grant select, insert, update, delete on public.pw_person_mbti to service_role;

commit;
