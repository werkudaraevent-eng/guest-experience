-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, Foto kelompok (owner's decision, 24 Dec 2026): the members of a kelompok set their team's photo
-- from Kelompokku, at most 2 uploads per kelompok in total; Admin WAM 2026 can always set it, and resets the count.
--   mw_groups.photo_key          the photo in private storage (main-wam/kelompok/<group id>/<uuid>.jpg), or null
--   mw_groups.photo_changes      how many times members uploaded it (the server refuses at 2; admin resets to 0)
--   mw_groups.photo_updated_at   when it last changed (the browser's cache version)
--   mw_groups.photo_updated_by   who changed it last (a member or the admin), null when that person is gone
-- Order against the deploy: either order works; before this runs Kelompokku shows no photo and its upload says
-- the feature waits, and Admin shows "menunggu pembaruan sistem" (src/lib/server/main-wam/kelompok-foto.ts).
-- mw_groups already has RLS on and its grants are untouched (migration 202611200001): server only, service role.
-- ROLLBACK (by hand): drop index public.mw_groups_photo_updated_by; alter table public.mw_groups drop column photo_updated_by, drop column photo_updated_at,
--   drop column photo_changes, drop column photo_key; (the files under main-wam/kelompok/ stay in storage).
begin;

alter table public.mw_groups
  add column if not exists photo_key text,
  add column if not exists photo_changes integer not null default 0 check (photo_changes >= 0),
  add column if not exists photo_updated_at timestamptz,
  add column if not exists photo_updated_by uuid references public.employees (id) on delete set null;

-- Every foreign key has an index led by it (audit L1).
create index if not exists mw_groups_photo_updated_by on public.mw_groups (photo_updated_by);

commit;
