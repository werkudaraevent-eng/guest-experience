-- Journey Hosting, several meals per visit and up to 999 people per guest row (12 Dec 2026, the owner's corrected request flow): a visit
-- may need breakfast and lunch both. hosting_visits.meal keeps the picked keys joined by commas
-- ("pagi,siang"), "tidak" when none. Keys never hold a comma (src/lib/hosting/meals.ts, MEAL_KEY).
-- Undo: update public.hosting_visits set meal = split_part(meal, ',', 1);
--       then put back the single-key check of 202612100003.
begin;
alter table public.hosting_visits drop constraint if exists hosting_visits_meal_key;
alter table public.hosting_visits add constraint hosting_visits_meal_key
  check (meal ~ '^[a-z0-9-]{1,32}(,[a-z0-9-]{1,32}){0,11}$');

-- 2. A guest row may stand for up to 999 people (was 500), and a person may bring others too.
alter table public.hosting_guests drop constraint if exists hosting_guests_people_check;
alter table public.hosting_guests add constraint hosting_guests_people_check check (people is null or people between 1 and 999);
commit;
notify pgrst, 'reload schema';
