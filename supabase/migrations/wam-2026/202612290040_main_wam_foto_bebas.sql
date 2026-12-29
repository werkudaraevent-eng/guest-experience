-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, rides outside the app's list (owner, 29 Dec 2026): at BNS and Jatim Park 1 a kelompok also sends photos of
-- rides and games that are not in the app, checked by the panitia, for points. Needs 202612190003 (games).
--   mw_free_photos  one row per photo: the place, the ride's name as typed and its key (letters and digits only), the
--                   sender, the file in private storage, and the panitia's decision.
-- One live photo per ride, kelompok and place; a rejected one does not count. The points are a rule in the app.
-- Order against the deploy: before or after. Without this table the app does not show the feature.
-- Safe to run again. Nothing existing is changed.
-- ROLLBACK (by hand; the photos' rows are lost): drop table public.mw_free_photos;
begin;

create table if not exists public.mw_free_photos (
  id uuid primary key default gen_random_uuid(),
  venue text not null check (venue in ('bns', 'jtp1')),
  group_id uuid not null references public.mw_groups(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  ride_name text not null check (char_length(ride_name) between 1 and 60),
  ride_key text not null check (char_length(ride_key) > 0),
  file_key text not null,
  status text not null default 'ditinjau' check (status in ('ditinjau', 'sah', 'ditolak')),
  review_note text,
  reviewed_by uuid references public.employees(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists mw_free_photos_ride_idx on public.mw_free_photos (group_id, venue, ride_key) where status <> 'ditolak';
create index if not exists mw_free_photos_queue_idx on public.mw_free_photos (venue, status, created_at);
create index if not exists mw_free_photos_emp_idx on public.mw_free_photos (employee_id);
create index if not exists mw_free_photos_reviewer_idx on public.mw_free_photos (reviewed_by);

alter table public.mw_free_photos enable row level security;
revoke all on public.mw_free_photos from public, anon, authenticated;
grant select, insert, update, delete on public.mw_free_photos to service_role;

commit;

notify pgrst, 'reload schema';
