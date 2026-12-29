-- Execute ONLY against the disposable PostgreSQL migration-check container.
-- WAM 2026, Reset hasil uji (migration 202612290050): refused outside mode uji and while someone who is not a penguji has
-- results; clears exactly what mw_uji_targets() lists; every other table keeps every row; the copy brings all of it back.
begin;
create temp table cek (tbl text primary key, awal text, akhir text, ulang text) on commit drop;
grant all on cek to service_role;
create function pg_temp.sidik(p_table text) returns text language plpgsql as $$
declare h text; begin execute format('select md5(coalesce(string_agg(to_jsonb(x)::text, chr(10) order by to_jsonb(x)::text), '''')) from public.%I x', p_table) into h; return h; end $$;

do $$
declare
  acara uuid; tim uuid; rani uuid; sari uuid; luar uuid; foto uuid; dipakai uuid; misi uuid; sesi uuid; opsi uuid; kabar uuid; pilihan uuid; pra uuid;
  spot uuid; gts uuid; kotak uuid; wahana uuid; tampil uuid; kategori uuid;
  jawab jsonb; sebelum bigint; t record; salah text; kolom text;
begin
  select id into acara from public.pw_events where kind = 'wam' limit 1;
  insert into public.employees (full_name, nickname) values ('Rani Contoh Reset', 'Rani') returning id into rani;
  insert into public.employees (full_name, nickname) values ('Sari Contoh Reset', 'Sari') returning id into sari;
  insert into public.employees (full_name, nickname) values ('Luar Contoh Reset', 'Luar') returning id into luar;
  insert into public.mw_testers (employee_id) select id from public.employees where id <> luar on conflict do nothing;
  insert into public.mw_groups (number, name, sort) values (90, 'Tim Reset', 90) returning id into tim;
  insert into public.mw_group_members (group_id, employee_id) values (tim, rani);

  -- Results of a test, one of (nearly) each kind.
  insert into public.mw_gts_spots (name, image_key) values ('Tempat Reset', '/icon.png') returning id into spot;
  insert into public.mw_gts_sessions (title, status, opens_at, closes_at) values ('Sesi Reset', 'selesai', now(), now()) returning id into gts;
  insert into public.mw_gts_attempts (session_id, level, employee_id, group_id, spot_id) values (gts, 1, rani, tim, spot);
  insert into public.mw_bingo_cells (row_idx, col_idx, category, title, points) values (3, 3, 'Rides', 'Kotak Reset', 100)
    on conflict do nothing;
  select id into kotak from public.mw_bingo_cells limit 1;
  insert into public.mw_bingo_submissions (cell_id, group_id, employee_id, file_key) values (kotak, tim, rani, 'x');
  insert into public.mw_wahana_rides (name, tier, points) values ('Wahana Reset', 'Seru', 100) returning id into wahana;
  insert into public.mw_wahana_slots (ride_id, group_id, employee_id, expires_at) values (wahana, tim, rani, now());
  insert into public.mw_free_photos (venue, group_id, employee_id, ride_name, ride_key, file_key) values ('bns', tim, rani, 'Komidi', 'komidi', 'x');
  insert into public.mw_karaoke_battles (sort, group_a_id, status) values (90, tim, 'menunggu') returning id into tampil;
  insert into public.mw_karaoke_votes (battle_id, team_group_id, voter_id, vocal, stage, teamwork) values (tampil, tim, sari, 5, 5, 5);
  insert into public.mw_vote_sessions (title, status, opens_at) values ('Vote Reset', 'dibuka', now()) returning id into sesi;
  insert into public.mw_vote_options (session_id, label) values (sesi, 'A') returning id into opsi;
  insert into public.mw_vote_ballots (session_id, option_id, voter_id, score) values (sesi, opsi, rani, 5);
  insert into public.mw_group_point_adjustments (group_id, points, reason) values (tim, 10, 'WAM Olympics: nilai manual');
  insert into public.mw_missions (title, kind, points) values ('Misi Reset', 'foto', 10) returning id into misi;
  insert into public.mw_photos (owner_id, client_id, file_key, size, width, height) values (rani, gen_random_uuid(), 'main-wam/momen/' || gen_random_uuid() || '.jpg', 1000, 800, 1000) returning id into foto;
  insert into public.mw_photos (owner_id, client_id, file_key, size, width, height) values (sari, gen_random_uuid(), 'main-wam/momen/' || gen_random_uuid() || '.jpg', 1000, 800, 1000) returning id into dipakai;
  insert into public.mw_mission_completions (mission_id, employee_id, source, status, photo_id) values (misi, rani, 'foto', 'disetujui', foto);
  insert into public.mw_photo_comments (photo_id, employee_id, body) values (foto, sari, 'Keren');
  insert into public.mw_photo_reactions (photo_id, employee_id, emoji) values (foto, sari, '❤️');
  insert into public.mw_award_categories (title, method, nominee_kind) values ('Kategori Reset', 'juri', 'foto') returning id into kategori;
  insert into public.mw_award_nominees (category_id, photo_id, label) values (kategori, dipakai, 'Foto pilihan');
  insert into public.pw_settings (key, value) values ('mwo_atur', '{"a":1}'), ('mwo_pool_reset', '{}'), ('mwo_hasil_reset', '{}'), ('mwo_laga_reset_a1', '{}'), ('mwk_podium', '{}'), ('mwc_reset', '{}'), ('mwp_reset', '{}'),
    ('mwx_reset', '{}'), ('mwoxhasil_reset', '{}'), ('pohon_reset', '{}') on conflict (key) do nothing;
  insert into public.pw_announcements (event_id, kind, title, body) values (acara, 'sesi', 'Game dibuka', '') returning id into kabar;
  insert into public.mw_notes (announcement_id, kind) values (kabar, 'kuis');
  insert into public.pw_notification_receipts (announcement_id, employee_id) values (kabar, rani);
  insert into public.pw_announcements (event_id, kind, title, body) values (acara, 'sesi', 'Pilihan', '') returning id into pilihan;
  insert into public.mw_notes (announcement_id, kind) values (pilihan, 'pengumuman');
  insert into public.mw_choices (announcement_id, mode, max_picks, closes_at) values (pilihan, 'satu', 1, now() + interval '1 day');
  insert into public.pw_notification_receipts (announcement_id, employee_id) values (pilihan, rani);
  insert into public.pw_announcements (event_id, kind, title, body) values (acara, 'sesi', 'Kabar Pra WAM', '') returning id into pra;
  insert into public.pw_notification_receipts (announcement_id, employee_id) values (pra, rani);
  insert into public.mw_special_recipients (kind, employee_id, seq, test) values ('undangan', rani, 900, true);
  update public.mw_special_sends set sent_at = now(), send_at = now() - interval '1 day', sent_count = 1, test_sent_at = now() where kind = 'undangan';
  update public.mw_special_sends set send_at = '2027-01-08 10:00+07', test_sent_at = now() where kind = 'wrapped';
  insert into public.mw_meal_picks (employee_id, question, option) select rani, 'contoh', 'contoh' where to_regclass('public.mw_meal_picks') is not null on conflict do nothing;

  insert into cek (tbl, awal) select c.relname, pg_temp.sidik(c.relname) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r';

  set local role service_role;
  -- Outside mode uji: refused, nothing changes.
  foreach kolom in array array['pra', 'semua'] loop
    update public.mw_settings set mode = kolom where true;
    begin perform public.mw_uji_reset(true, rani); raise exception 'a reset in mode % should be refused', kolom;
    exception when raise_exception then if sqlerrm <> 'MW_UJI_ONLY' then raise; end if; end;
  end loop;
  update public.mw_settings set mode = 'uji' where true;
  -- Somebody outside the penguji has a result: refused.
  insert into public.mw_photo_reactions (photo_id, employee_id, emoji) values (foto, luar, '🔥');
  if (public.mw_uji_reset(false)->>'outsiders')::int <> 1 then raise exception 'one outsider expected, got %', public.mw_uji_reset(false)->>'outsiders'; end if;
  begin perform public.mw_uji_reset(true, rani); raise exception 'an outsider should stop the reset';
  exception when raise_exception then if sqlerrm <> 'MW_UJI_OUTSIDERS' then raise; end if; end;
  delete from public.mw_photo_reactions where employee_id = luar;
  if exists (select 1 from public.mw_uji_resets) then raise exception 'a refused reset should leave no trace'; end if;

  -- Counting changes nothing.
  jawab := public.mw_uji_reset(false);
  if (select count(*) from cek where tbl <> 'mw_settings' and awal <> pg_temp.sidik(tbl)) > 0 then raise exception 'counting should change nothing'; end if;
  if (jawab->'counts'->>'olahraga')::int <> 2 or (jawab->'counts'->>'karaoke_setelan')::int < 1 then raise exception 'wrong counts %', jawab; end if;

  jawab := public.mw_uji_reset(true, rani);
  reset role;
  update cek set akhir = pg_temp.sidik(tbl);

  -- Every table that is not listed and not set back keeps every row.
  select string_agg(tbl, ', ') into salah from cek where awal <> akhir and tbl not in (select u.tbl from public.mw_uji_targets() u)
    and tbl not in ('mw_settings', 'mw_uji_resets', 'mw_gts_sessions', 'mw_vote_sessions', 'mw_award_night_state', 'mw_special_sends', 'mw_notes');
  if salah is not null then raise exception 'tables that should be untouched changed: %', salah; end if;
  -- What is listed is empty now.
  for t in select * from public.mw_uji_targets() loop
    execute format('select count(*) from public.%I x where %s', t.tbl, t.cond) into sebelum;
    if sebelum > 0 then raise exception '% still has % rows', t.tbl, sebelum; end if;
  end loop;
  -- The rows that share a table with test results.
  if (select count(*) from public.pw_settings where key in ('mwo_atur', 'mwo_pool_reset', 'mwx_reset', 'mwoxhasil_reset', 'pohon_reset')) <> 5 then raise exception 'a setup or a Pra WAM setting went away'; end if;
  if (select count(*) from public.pw_announcements where id in (pilihan, pra)) <> 2 or (select count(*) from public.pw_notification_receipts where announcement_id in (pilihan, pra)) <> 2 then raise exception 'a Pra WAM note or a choice went away'; end if;
  if not exists (select 1 from public.mw_choices where announcement_id = pilihan) then raise exception 'the choice went away'; end if;
  if (select array_agg(id) from public.mw_photos) is distinct from array[dipakai] then raise exception 'only the nominated photo should stay'; end if;
  if exists (select 1 from public.mw_gts_sessions where status <> 'belum' or opens_at is not null) or exists (select 1 from public.mw_vote_sessions where status <> 'menunggu') then raise exception 'a game stayed open'; end if;
  -- A kiriman sent in the test is a draft again and does not leave by itself; one planned for later keeps its time.
  if exists (select 1 from public.mw_special_sends where sent_at is not null or test_sent_at is not null or send_at <= now()) then raise exception 'a kiriman would leave again'; end if;
  if (select send_at from public.mw_special_sends where kind = 'wrapped') is distinct from '2027-01-08 10:00+07'::timestamptz then raise exception 'the planned time should stay'; end if;
  -- A second reset on a clean app is fine.
  perform public.mw_uji_reset(true, null);

  -- The copy brings everything back (as a person would do it by hand, without triggers).
  set local session_replication_role = replica;
  for t in select r.key as tbl, r.value as rows from public.mw_uji_resets u, jsonb_each(u.saved) r where u.id = (jawab->>'id')::uuid loop
    if t.tbl in ('mw_gts_sessions', 'mw_vote_sessions', 'mw_karaoke_state', 'mw_karaoke_battles', 'mw_award_night_state', 'mw_special_sends', 'mw_notes') then execute format('delete from public.%I where true', t.tbl); end if;
    execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1)', t.tbl, t.tbl) using t.rows;
  end loop;
  set local session_replication_role = origin;
  select string_agg(tbl, ', ') into salah from cek where awal <> pg_temp.sidik(tbl) and tbl not in ('mw_settings', 'mw_uji_resets');
  if salah is not null then raise exception 'the copy does not bring back: %', salah; end if;
end $$;

-- Nobody but the server.
do $$ begin
  if has_table_privilege('authenticated', 'public.mw_uji_resets', 'select') or has_table_privilege('anon', 'public.mw_uji_resets', 'select')
    or has_function_privilege('authenticated', 'public.mw_uji_reset(boolean, uuid)', 'execute') or has_function_privilege('anon', 'public.mw_uji_reset(boolean, uuid)', 'execute') then
    raise exception 'the reset must stay with the server'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.mw_uji_resets'::regclass) then raise exception 'mw_uji_resets needs row level security'; end if;
end $$;
rollback;
select 'PASS: reset hasil uji' as hasil;
