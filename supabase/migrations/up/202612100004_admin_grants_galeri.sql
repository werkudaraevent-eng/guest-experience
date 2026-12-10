-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Unggah foto as its own admin grant (10 Dec 2026): a documentation team or event committee can be given only
-- /admin/up (albums, QR, Wishing Wall, hiding items, TV, original downloads) in Super admin → Akses admin.
-- admin_grants.apps gains 'galeri'. Until this runs only the super admin opens /admin/up, and saving the
-- Unggah foto box answers "menunggu migrasi".
--
-- ROLLBACK (by hand): update public.admin_grants set apps = array_remove(apps, 'galeri');
--   then restore the check of 202612080009 without 'galeri'.
begin;

alter table public.admin_grants drop constraint if exists admin_grants_apps_check;
alter table public.admin_grants add constraint admin_grants_apps_check
  check (apps <@ array['acara', 'friday_sharing', 'your_visit', 'wam', 'kuesioner', 'tv', 'wellbeing', 'wam_acara', 'hr', 'coffee', 'karyawan', 'hosting', 'galeri']::text[]);

commit;
notify pgrst, 'reload schema';
