-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization. After 202611060007.
--
-- Tanggal lahir (8 Dec 2026): the birthday card on the office TV. The "Ulang tahun karyawan" template plays a card for each
-- active employee whose day and month are today. Filled in Data karyawan (Ubah karyawan); empty means no card. The year is kept
-- (a date) but only the day and month are used.
--
-- ROLLBACK (by hand): alter table public.employees drop column birth_date;
begin;

alter table public.employees add column if not exists birth_date date;

commit;
