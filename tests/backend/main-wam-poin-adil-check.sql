-- Execute ONLY against the disposable PostgreSQL migration-check container.
-- Main WAM, fair points for reactions and comments (migration 202612310030): a day's points shrink with the count, a bot's
-- pace and a copied or empty comment earn nothing, and what was earned before fair_since stays as it was.
begin;
set local role service_role;
do $$
declare
  rani uuid; sari uuid; foto uuid[] := '{}'; satu uuid; dapat integer;
begin
  insert into public.employees (full_name, nickname) values ('Rani Contoh Adil', 'Rani') returning id into rani;
  insert into public.employees (full_name, nickname) values ('Sari Contoh Adil', 'Sari') returning id into sari;
  update public.mw_point_rules set reaction_points = 2, comment_points = 5, interaction_daily_max = 30, interaction_half_until = 90, fair_since = '2027-01-06 12:00+07';
  for i in 1..120 loop
    insert into public.mw_photos (owner_id, client_id, file_key, size, width, height)
      values (rani, gen_random_uuid(), 'main-wam/momen/' || gen_random_uuid() || '.jpg', 1000, 800, 1000) returning id into satu;
    foto := foto || satu;
  end loop;

  -- The day before: thirty reactions in one minute stop at the old cap, and stay there.
  insert into public.mw_photo_reactions (photo_id, employee_id, emoji, created_at) select foto[i], sari, '👏', '2027-01-05 10:00+07' from generate_series(1, 30) i;
  perform public.mw_refresh_interaction_points(sari);
  if (select points from public.mw_point_entries where employee_id = sari) <> 30 then raise exception 'a day before fair_since keeps the old cap'; end if;

  -- The day itself, before noon: also a burst, counted as it was; the scale already holds for the whole day (40 becomes 30 + 5).
  insert into public.mw_photo_reactions (photo_id, employee_id, emoji, created_at) select foto[i], sari, '👏', '2027-01-06 10:00+07' from generate_series(31, 50) i;
  perform public.mw_refresh_interaction_points(sari);
  select points into dapat from public.mw_point_entries where employee_id = sari and ref like '%2027-01-06';
  if dapat <> 35 then raise exception 'the day it starts: want 35, got %', dapat; end if;

  -- After it: of 15 reactions in one minute ten earn (20), and a calm one two minutes later earns again (22).
  insert into public.mw_photo_reactions (photo_id, employee_id, emoji, created_at) select foto[i], sari, '👏', '2027-01-07 10:00+07'::timestamptz + i * interval '1 second' from generate_series(51, 65) i;
  insert into public.mw_photo_reactions (photo_id, employee_id, emoji, created_at) values (foto[66], sari, '👏', '2027-01-07 10:05+07');
  perform public.mw_refresh_interaction_points(sari);
  select points into dapat from public.mw_point_entries where employee_id = sari and ref like '%2027-01-07';
  if dapat <> 22 then raise exception 'a burst: want 22, got %', dapat; end if;

  -- Comments: the same words earn on three photos, however they are written; emoji and two letters earn nothing, but a real
  -- comment on that same photo still does. 3 + 1 = 4 photos, 20 points.
  insert into public.mw_photo_comments (photo_id, employee_id, body, created_at)
    select foto[i], sari, case when i % 2 = 0 then 'Keren!!' else 'keren 🔥' end, '2027-01-08 10:00+07'::timestamptz + i * interval '1 minute' from generate_series(1, 6) i;
  insert into public.mw_photo_comments (photo_id, employee_id, body, created_at) values
    (foto[7], sari, '🔥🔥🔥', '2027-01-08 11:00+07'), (foto[8], sari, 'ok', '2027-01-08 11:01+07'), (foto[8], sari, 'Bagus sekali fotonya', '2027-01-08 11:02+07');
  perform public.mw_refresh_interaction_points(sari);
  select points into dapat from public.mw_point_entries where employee_id = sari and ref like '%2027-01-08';
  if dapat <> 20 then raise exception 'comments: want 20, got %', dapat; end if;

  -- The scale: 100 calm reactions are 200 points: 30, then 60 by half, then 110 by a tenth.
  delete from public.mw_photo_reactions where employee_id = sari;
  insert into public.mw_photo_reactions (photo_id, employee_id, emoji, created_at) select foto[i], sari, '👏', '2027-01-07 08:00+07'::timestamptz + i * interval '1 minute' from generate_series(1, 100) i;
  perform public.mw_refresh_interaction_points(sari);
  select points into dapat from public.mw_point_entries where employee_id = sari and ref like '%2027-01-07';
  if dapat <> 71 then raise exception 'the scale: want 71, got %', dapat; end if;

  -- Admin can put the hard cap back, or turn all of it off.
  update public.mw_point_rules set interaction_half_until = 0;
  perform public.mw_refresh_interaction_points();
  if (select max(points) from public.mw_point_entries where employee_id = sari) <> 30 then raise exception 'half_until 0 ends the day at the cap'; end if;
  update public.mw_point_rules set interaction_half_until = 90, interaction_daily_max = 0;
  perform public.mw_refresh_interaction_points();
  if exists (select 1 from public.mw_point_entries where employee_id = sari) then raise exception 'a cap of 0 gives nothing'; end if;
end $$;
reset role;
do $$ begin
  if has_function_privilege('anon', 'public.mw_refresh_interaction_points(uuid)', 'execute') or has_function_privilege('authenticated', 'public.mw_refresh_interaction_points(uuid)', 'execute') then
    raise exception 'anon and authenticated must not run it'; end if;
end $$;
rollback;
select 'main-wam-poin-adil: OK' as hasil;
