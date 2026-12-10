-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Unggah foto, the Wishing Wall's plan (10 Dec 2026, the owner's ask for the CTL night): a wish album's wall shows the wishes
-- only from a set time (e.g. 18.00 WIB); before it, the wall plays the photos of a photo album (the field photographers' album,
-- e.g. /up/ctl-foto) with its signature. Set in Admin Unggah foto → Pengaturan. Before this runs every wall shows its wishes
-- at once, as now, and saving a time answers "menunggu migrasi".
--
-- ROLLBACK (by hand): alter table public.up_albums drop column if exists wishes_at, drop column if exists wall_album_id;
begin;

alter table public.up_albums
  add column if not exists wishes_at timestamptz,
  add column if not exists wall_album_id uuid references public.up_albums(id) on delete set null;

alter table public.up_albums drop constraint if exists up_albums_wall_not_self;
alter table public.up_albums add constraint up_albums_wall_not_self check (wall_album_id is null or wall_album_id <> id);

commit;
notify pgrst, 'reload schema';
