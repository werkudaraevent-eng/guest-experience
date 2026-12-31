-- Execute ONLY against the disposable PostgreSQL migration-check container.
-- Main WAM, points for reactions and comments (migration 202612270020): once per photo, never on one's own photo, a
-- daily cap in WIB, taken back with the reaction or the comment, nothing for an intern. These hold for the days before
-- migration 202612310030 too, so fair_since is put after them; what comes from then on: main-wam-poin-adil-check.sql.
begin;
set local role service_role;
do $$
declare
  rani uuid; sari uuid; magang uuid; foto uuid[] := '{}'; satu uuid; milik_sari uuid; komentar uuid;
begin
  insert into public.employees (full_name, nickname) values ('Rani Contoh Interaksi', 'Rani') returning id into rani;
  insert into public.employees (full_name, nickname) values ('Sari Contoh Interaksi', 'Sari') returning id into sari;
  insert into public.employees (full_name, nickname, position) values ('Gita Contoh Interaksi', 'Gita', 'Intern Event') returning id into magang;
  update public.mw_point_rules set reaction_points = 2, comment_points = 5, interaction_daily_max = 30, fair_since = 'infinity';
  for i in 1..20 loop
    insert into public.mw_photos (owner_id, client_id, file_key, size, width, height)
      values (rani, gen_random_uuid(), 'main-wam/momen/' || gen_random_uuid() || '.jpg', 1000, 800, 1000) returning id into satu;
    foto := foto || satu;
  end loop;
  insert into public.mw_photos (owner_id, client_id, file_key, size, width, height)
    values (sari, gen_random_uuid(), 'main-wam/momen/' || gen_random_uuid() || '.jpg', 1000, 800, 1000) returning id into milik_sari;

  -- 6 Jan, 23.30 and 7 Jan, 00.30 WIB are two days, though one day in UTC.
  insert into public.mw_photo_reactions (photo_id, employee_id, emoji, created_at) values (foto[1], sari, '❤️', '2027-01-06 23:30+07'), (foto[2], sari, '❤️', '2027-01-07 00:30+07');
  insert into public.mw_photo_comments (photo_id, employee_id, body, created_at) values (foto[1], sari, 'Keren', '2027-01-06 20:00+07') returning id into komentar;
  insert into public.mw_photo_comments (photo_id, employee_id, body, created_at) values (foto[1], sari, 'Sekali lagi', '2027-01-07 09:00+07'), (milik_sari, sari, 'Balas di foto sendiri', '2027-01-06 21:00+07');
  perform public.mw_refresh_interaction_points(sari);
  perform public.mw_refresh_interaction_points(sari);
  if (select array_agg(points order by ref) from public.mw_point_entries where employee_id = sari) is distinct from array[7, 2] then
    raise exception 'one reaction and one commented photo on day one, one reaction on day two, got %', (select array_agg(points order by ref) from public.mw_point_entries where employee_id = sari); end if;

  -- Hidden by panitia: the next shown comment on that photo counts instead, on its own day; none left: none.
  update public.mw_photo_comments set status = 'disembunyikan' where id = komentar;
  perform public.mw_refresh_interaction_points(sari);
  if (select array_agg(points order by ref) from public.mw_point_entries where employee_id = sari) is distinct from array[2, 7] then raise exception 'a hidden comment should not count'; end if;
  -- A reaction taken back takes its points; the empty day goes.
  delete from public.mw_photo_reactions where employee_id = sari and photo_id = foto[1];
  perform public.mw_refresh_interaction_points(sari);
  if (select array_agg(points order by ref) from public.mw_point_entries where employee_id = sari) is distinct from array[7] then raise exception 'a reaction taken back should not count'; end if;

  -- Another emoji the next day moves the reaction: never paid on both days.
  update public.mw_photo_reactions set emoji = '🔥', created_at = '2027-01-08 10:00+07' where employee_id = sari and photo_id = foto[2];
  perform public.mw_refresh_interaction_points(sari);
  if (select sum(points) from public.mw_point_entries where employee_id = sari) <> 7 then raise exception 'changing the emoji should not pay again'; end if;

  -- The cap of a day.
  insert into public.mw_photo_reactions (photo_id, employee_id, emoji, created_at) select id, sari, '👏', '2027-01-08 11:00+07' from unnest(foto) id on conflict do nothing;
  perform public.mw_refresh_interaction_points(sari);
  if (select max(points) from public.mw_point_entries where employee_id = sari) <> 30 then raise exception 'the daily cap should hold'; end if;

  -- An intern earns nothing, and the numbers Admin sets apply to everyone at once.
  insert into public.mw_photo_reactions (photo_id, employee_id, emoji) values (foto[3], magang, '❤️');
  perform public.mw_refresh_interaction_points(magang);
  update public.mw_point_rules set reaction_points = 1, comment_points = 0;
  perform public.mw_refresh_interaction_points();
  if exists (select 1 from public.mw_point_entries where employee_id = magang) then raise exception 'an intern should earn nothing'; end if;
  if (select sum(points) from public.mw_point_entries where employee_id = sari) <> 20 then raise exception 'the new numbers should apply to every day'; end if;
  update public.mw_point_rules set interaction_daily_max = 0;
  perform public.mw_refresh_interaction_points();
  if exists (select 1 from public.mw_point_entries where kind = 'interaksi') then raise exception 'a cap of 0 should give nothing'; end if;
end $$;
reset role;
do $$ begin
  if has_function_privilege('anon', 'public.mw_refresh_interaction_points(uuid)', 'execute') or has_function_privilege('authenticated', 'public.mw_refresh_interaction_points(uuid)', 'execute') then
    raise exception 'anon and authenticated must not run it'; end if;
end $$;
rollback;
select 'main-wam-poin-interaksi: OK' as hasil;
