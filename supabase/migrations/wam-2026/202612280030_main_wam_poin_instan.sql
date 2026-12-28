-- LOCAL REVIEW ONLY. Do not run against production without the owner's approval.
-- Main WAM, small points for sending an Instan (owner, 28 Dec 2026). Run after 202612270020 and 202612280020. Safe to run again.
--   mw_point_rules    two new numbers, set in Admin WAM 2026: points per Instan (default 5) and the most they give one
--                     person in a day, WIB (default 30). 0 turns them off.
--   mw_point_entries  a new kind, `instan` (ref: the photo), written by the app when an Instan is kept and removed with it.
-- Order against the deploy: either order works; before it runs an Instan gives no points.
-- After it, do not run 202612270020 again: its list of kinds has no `instan`.
-- ROLLBACK (by hand): delete from public.mw_point_entries where kind = 'instan';
--   restore mw_point_entries_kind_check to ('misi', 'manual', 'momen', 'gratitude', 'karbon', 'interaksi');
--   alter table public.mw_point_rules drop column instan_points, drop column instan_daily_max.
begin;

alter table public.mw_point_rules add column if not exists instan_points integer not null default 5 check (instan_points between 0 and 100);
alter table public.mw_point_rules add column if not exists instan_daily_max integer not null default 30 check (instan_daily_max between 0 and 1000);

alter table public.mw_point_entries drop constraint if exists mw_point_entries_kind_check;
alter table public.mw_point_entries add constraint mw_point_entries_kind_check check (kind in ('misi', 'manual', 'momen', 'gratitude', 'karbon', 'interaksi', 'instan'));

commit;
