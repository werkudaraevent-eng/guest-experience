-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, the games in the train. Guess the Spot starts at 2 x 2 (owner, 29 Dec 2026): 2, 3, 4, 5 and, in the bonus, 6 pieces a side,
-- instead of 4 to 8. Needs 202612190003 (games).
--   mw_gts_slots.grid_size  2 and 3 are allowed now, and every slot still at its old first size gets the new one.
--                           A size chosen in Admin that differs from the old first size stays.
--   mw_guides aturan-game   "dari lima clue" is gone: a colleague has one to five now (owner, 29 Dec 2026). Only those
--                           words are replaced, whatever else Admin wrote stays.
-- Points, target times, photos and answers already given are not touched.
-- Order against the deploy: run this BEFORE the release. The app that is live now plays the smaller boards too;
-- the new app cannot add a game in Admin while the database still refuses 2 and 3.
-- Safe to run again: nothing is left at the old first sizes.
-- ROLLBACK (by hand): update public.mw_gts_slots set grid_size = level + 3 where grid_size = level + 1;
--   then drop and add the constraint below with (4, 5, 6, 7, 8).
begin;

alter table public.mw_gts_slots drop constraint if exists mw_gts_slots_grid_size_check;
alter table public.mw_gts_slots add constraint mw_gts_slots_grid_size_check check (grid_size between 2 and 8);
update public.mw_gts_slots set grid_size = level + 1 where grid_size = level + 3;
update public.mw_guides set body = replace(body, 'tebak rekanmu dari lima clue, lalu', 'tebak rekanmu dari clue-nya, lalu') where slug = 'aturan-game' and body like '%tebak rekanmu dari lima clue, lalu%';

commit;

notify pgrst, 'reload schema';

-- The result to look at: papan 2, 3, 4, 5, 6 for level 1 to 5 of each game.
select s.title as game, l.level as tingkat, l.grid_size as papan from public.mw_gts_slots l join public.mw_gts_sessions s on s.id = l.session_id order by s.sort, l.level;
