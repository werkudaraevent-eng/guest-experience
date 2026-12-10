-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Journey Hosting, meal options and rooms from the floor plan (10 Dec 2026, the owner's ask):
--   1. hosting_visits.meal was one of three fixed words ('tidak', 'kopi', 'siang'). It now keeps the key
--      of an option HR/GA name and describe in Admin Hosting → Pengaturan (src/lib/hosting/meals.ts):
--      a short slug made from the option's name. The old check is replaced by a shape check, so an
--      option removed later never breaks the visits that had it (the app reads a missing key as the
--      built-in name, else as the key).
--   2. hosting_settings.meals: the options in order, [{key, name, description}], starting with the five
--      the owner asked for (Tanpa makanan, Coffee break, Breakfast, Makan siang, Early dinner). 'tidak'
--      (no meal) is always one of them; the server puts it back if it goes missing.
--   3. hosting_settings.venue_rooms: the rooms of the office floor plan (pw_rooms.id, the rooms WAM Book,
--      Booking Kantor and WG Coffee use) that guests may be given. By id, not by name, so a room renamed
--      in Admin WAM stays ticked; an id of a room that is gone is ignored by the app. No foreign key (an
--      array cannot carry one). The visit itself still keeps the room as text (details.venue), so the
--      BEO and old visits read as before. hosting_settings.venues (the typed list) stays: since this
--      change it holds the places outside the plan.
-- Before this runs the app reads the three old meals and the typed rooms (src/lib/server/hosting/visits.ts).
-- Runs after 202612080009_hosting.sql.
--
-- ROLLBACK (by hand; first set every visit back to an old key, or the check below fails):
--   update public.hosting_visits set meal = 'tidak' where meal not in ('tidak', 'kopi', 'siang');
--   alter table public.hosting_visits drop constraint if exists hosting_visits_meal_key;
--   alter table public.hosting_visits add constraint hosting_visits_meal_check check (meal in ('tidak', 'kopi', 'siang'));
--   alter table public.hosting_settings drop column if exists meals, drop column if exists venue_rooms;
begin;

-- 1. The meal is a key, not one of three words. The inline check of 202612080009 got Postgres' own name.
alter table public.hosting_visits drop constraint if exists hosting_visits_meal_check;
alter table public.hosting_visits drop constraint if exists hosting_visits_meal_key;
alter table public.hosting_visits add constraint hosting_visits_meal_key check (meal ~ '^[a-z0-9-]{1,32}$');

-- 2 and 3. The options and the ticked rooms, next to the other lists.
alter table public.hosting_settings
  add column if not exists meals jsonb not null default '[
    {"key": "tidak", "name": "Tanpa makanan", "description": "Tamu tidak disuguhi makanan atau minuman khusus."},
    {"key": "kopi", "name": "Coffee break", "description": "Kopi, teh, dan kudapan ringan."},
    {"key": "pagi", "name": "Breakfast", "description": "Sarapan sebelum acara dimulai."},
    {"key": "siang", "name": "Makan siang", "description": "Makan siang bersama tamu."},
    {"key": "sore", "name": "Early dinner", "description": "Makan malam lebih awal sebelum tamu pulang."}
  ]'::jsonb,
  add column if not exists venue_rooms uuid[] not null default '{}';

alter table public.hosting_settings drop constraint if exists hosting_settings_meals_list;
alter table public.hosting_settings add constraint hosting_settings_meals_list
  check (jsonb_typeof(meals) = 'array' and jsonb_array_length(meals) between 1 and 12);
alter table public.hosting_settings drop constraint if exists hosting_settings_venue_rooms_size;
alter table public.hosting_settings add constraint hosting_settings_venue_rooms_size
  check (cardinality(venue_rooms) <= 60);

commit;

notify pgrst, 'reload schema';
