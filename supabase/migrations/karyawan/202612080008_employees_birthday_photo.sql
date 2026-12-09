-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization. After 202612080006.
--
-- Foto ulang tahun (8 Dec 2026): one photo per employee for the birthday card on the office TV. The admin uploads it in Data
-- karyawan (Ubah karyawan); the browser cuts the person from the background first. The photo is kept in private storage under
-- karyawan/ulang-tahun/<employee id>/<uuid>.webp; only its key is kept here. `birthday_photo_cut` says the person was cut out
-- (so they stand in front of the frame on the card). The "Ulang tahun karyawan" TV template uses it by itself.
--
-- ROLLBACK (by hand): alter table public.employees drop column birthday_photo_key, drop column birthday_photo_cut, drop column birthday_photo_at;
begin;

alter table public.employees add column if not exists birthday_photo_key text;
alter table public.employees add column if not exists birthday_photo_cut boolean not null default false;
alter table public.employees add column if not exists birthday_photo_at timestamptz;
alter table public.employees drop constraint if exists employees_birthday_photo_key_shape;
alter table public.employees add constraint employees_birthday_photo_key_shape
  check (birthday_photo_key is null or birthday_photo_key ~ '^karyawan/ulang-tahun/[0-9a-f-]{36}/[0-9a-f-]{36}[.]webp$');

commit;
