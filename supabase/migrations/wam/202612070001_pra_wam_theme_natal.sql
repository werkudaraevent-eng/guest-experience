-- LOCAL REVIEW ONLY: the owner applies this in the Supabase SQL Editor, after 202611090001.
--
-- Tema aplikasi "Natal & Tahun Baru" (3 Des 2026): a third theme admins can pick in Admin WAM →
-- Tema aplikasi for December (snow, pine green, gold, a Santa hat on profile photos). This only
-- widens the allowed values; the theme in use does not change until an admin picks it.
--
-- ROLLBACK (by hand, only while no one uses 'natal'):
--   update public.pw_app_settings set theme = 'dream' where theme = 'natal';
--   alter table public.pw_app_settings drop constraint pw_app_settings_theme_check;
--   alter table public.pw_app_settings add constraint pw_app_settings_theme_check check (theme in ('dream', 'werkudara'));
begin;

alter table public.pw_app_settings drop constraint if exists pw_app_settings_theme_check;
alter table public.pw_app_settings add constraint pw_app_settings_theme_check check (theme in ('dream', 'werkudara', 'natal'));

commit;
