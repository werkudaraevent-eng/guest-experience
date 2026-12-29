-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, Menu makan can be changed in Admin (owner, 29 Dec 2026). Needs 202612280080 (vote makan).
--   mw_meal_vote.menu          the whole menu as one JSON list, checked by the server (mealsMenuSchema in
--                              src/lib/main-wam/makan.ts). NULL = nothing changed yet: the app's first menu shows.
--   mw_meal_vote.menu_version  goes up by one with each change, so two people never overwrite each other.
-- Picks (mw_meal_picks) are not touched: a dish taken off the menu stays in the JSON, marked, with its people.
-- Order against the deploy: either order works; before this runs the vote works as before and the menu cannot be changed.
-- Safe to run again: a menu already saved stays.
-- ROLLBACK (by hand, the changed menu is lost): alter table public.mw_meal_vote drop column menu, drop column menu_version;
begin;

alter table public.mw_meal_vote add column if not exists menu jsonb;
alter table public.mw_meal_vote add column if not exists menu_version integer not null default 0;
alter table public.mw_meal_vote drop constraint if exists mw_meal_vote_menu_list;
alter table public.mw_meal_vote add constraint mw_meal_vote_menu_list check (menu is null or jsonb_typeof(menu) = 'array');

commit;

notify pgrst, 'reload schema';

-- The result to look at: one row, menu_diubah = 0 the first time.
select active as tampil, menu_version as menu_diubah from public.mw_meal_vote;
