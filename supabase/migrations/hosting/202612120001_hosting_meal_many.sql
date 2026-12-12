-- Journey Hosting, several meals per visit (12 Dec 2026, the owner's corrected request flow): a visit
-- may need breakfast and lunch both. hosting_visits.meal keeps the picked keys joined by commas
-- ("pagi,siang"), "tidak" when none. Keys never hold a comma (src/lib/hosting/meals.ts, MEAL_KEY).
-- Undo: update public.hosting_visits set meal = split_part(meal, ',', 1);
--       then put back the single-key check of 202612100003.
begin;
alter table public.hosting_visits drop constraint if exists hosting_visits_meal_key;
alter table public.hosting_visits add constraint hosting_visits_meal_key
  check (meal ~ '^[a-z0-9-]{1,32}(,[a-z0-9-]{1,32}){0,11}$');
commit;
notify pgrst, 'reload schema';
