-- Execute ONLY against the disposable PostgreSQL migration-check container.
-- Main WAM, photographer gallery (migration 202612060001): the photographer, their albums and photos, the per-album
-- numbers, and that every table is server only. Photographers' photos live apart from mw_photos.
begin;
set local role service_role;
do $$
declare
  fotografer uuid; other uuid; album uuid; album_day uuid; sesi_id uuid;
  photo uuid; photo2 uuid; photo3 uuid;
  stats record;
begin
  insert into public.mw_photographers (name, studio, token_hash, token_hint, created_by)
    values ('Rina Lensa', 'Studio Aksara', repeat('a', 64), 'wxyz', 'Admin Contoh') returning id into fotografer;
  insert into public.mw_photographers (name, token_hash, token_hint) values ('Bimo', repeat('b', 64), 'abcd') returning id into other;

  -- The link is a hash, never the link; two photographers never share one.
  begin insert into public.mw_photographers (name, token_hash, token_hint) values ('Salah', 'bukan-hash', 'x'); raise exception 'UNEXPECTED: a token that is not a hash';
  exception when check_violation then null; end;
  begin insert into public.mw_photographers (name, token_hash, token_hint) values ('Kembar', repeat('a', 64), 'x'); raise exception 'UNEXPECTED: the same link twice';
  exception when unique_violation then null; end;
  begin insert into public.mw_photographers (name, token_hash, token_hint) values ('   ', repeat('c', 64), 'x'); raise exception 'UNEXPECTED: an empty name';
  exception when check_violation then null; end;
  begin insert into public.mw_photographers (name, studio, token_hash, token_hint) values ('Studio kosong', '  ', repeat('d', 64), 'x'); raise exception 'UNEXPECTED: an empty studio';
  exception when check_violation then null; end;

  -- Albums: "umum" (no day), a day, or a session; one per photographer per key.
  insert into public.mw_photographer_albums (photographer_id, key, kind, title) values (fotografer, 'umum', 'umum', 'Umum') returning id into album;
  insert into public.mw_photographer_albums (photographer_id, key, kind, title, day, sort_at)
    values (fotografer, 'hari:2027-01-05', 'hari', 'Sel, 5 Jan', '2027-01-05', '2027-01-04T17:00:00Z') returning id into album_day;
  insert into public.mw_sessions (title, kind, status, starts_at) values ('Pembukaan Contoh Foto', 'sesi', 'terbit', '2027-01-05T09:00:00+07:00') returning id into sesi_id;
  insert into public.mw_photographer_albums (photographer_id, key, kind, title, day, sort_at, session_id)
    values (fotografer, 'sesi:' || sesi_id, 'sesi', 'Pembukaan Contoh Foto', '2027-01-05', '2027-01-05T02:00:00Z', sesi_id);
  begin insert into public.mw_photographer_albums (photographer_id, key, kind, title) values (fotografer, 'umum', 'umum', 'Umum lagi'); raise exception 'UNEXPECTED: two Umum albums of one photographer';
  exception when unique_violation then null; end;
  insert into public.mw_photographer_albums (photographer_id, key, kind, title) values (other, 'umum', 'umum', 'Umum');
  begin insert into public.mw_photographer_albums (photographer_id, key, kind, title) values (fotografer, 'sembarang', 'umum', 'Salah'); raise exception 'UNEXPECTED: an album key that is not one';
  exception when check_violation then null; end;
  begin insert into public.mw_photographer_albums (photographer_id, key, kind, title, day) values (fotografer, 'hari:2027-01-06', 'hari', 'Rab, 6 Jan', null); raise exception 'UNEXPECTED: a day album without a day';
  exception when check_violation then null; end;
  begin insert into public.mw_photographer_albums (photographer_id, key, kind, title, day) values (fotografer, 'hari:2027-01-07', 'umum', 'Salah jenis', '2027-01-07'); raise exception 'UNEXPECTED: a kind that does not match its key';
  exception when check_violation then null; end;
  begin insert into public.mw_photographer_albums (photographer_id, key, kind, title) values (gen_random_uuid(), 'umum', 'umum', 'Tanpa fotografer'); raise exception 'UNEXPECTED: an album without a photographer';
  exception when foreign_key_violation then null; end;

  -- Photos: three keys, sizes bounded, the same file once per photographer.
  insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at)
    values (gen_random_uuid(), fotografer, album_day, repeat('1', 32), 'main-wam/fotografer/a.jpg', 'main-wam/fotografer/a-sedang.jpg', 'main-wam/fotografer/a-kecil.jpg', 1500000, 2560, 1707, '2027-01-05T02:10:00Z') returning id into photo;
  insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at)
    values (gen_random_uuid(), fotografer, album_day, repeat('2', 32), 'b', 'b2', 'b3', 1400000, 1707, 2560, '2027-01-05T02:20:00Z') returning id into photo2;
  insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at)
    values (gen_random_uuid(), fotografer, album_day, repeat('3', 32), 'c', 'c2', 'c3', 1300000, 2560, 1707, '2027-01-05T02:30:00Z') returning id into photo3;
  begin insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at)
    values (gen_random_uuid(), fotografer, album_day, repeat('1', 32), 'd', 'd2', 'd3', 1, 1, 1, now()); raise exception 'UNEXPECTED: the same file twice by one photographer';
  exception when unique_violation then null; end;
  insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at)
    values (gen_random_uuid(), other, (select id from public.mw_photographer_albums where photographer_id = other), repeat('1', 32), 'e', 'e2', 'e3', 1, 1, 1, now());
  begin insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at)
    values (gen_random_uuid(), fotografer, album_day, 'bukan-hex', 'f', 'f2', 'f3', 1, 1, 1, now()); raise exception 'UNEXPECTED: a client id that is not hex';
  exception when check_violation then null; end;
  begin insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at)
    values (gen_random_uuid(), fotografer, album_day, repeat('4', 32), 'g', 'g2', 'g3', 0, 1, 1, now()); raise exception 'UNEXPECTED: an empty file';
  exception when check_violation then null; end;
  begin insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at)
    values (gen_random_uuid(), fotografer, album_day, repeat('5', 32), 'h', 'h2', 'h3', 9000000, 1, 1, now()); raise exception 'UNEXPECTED: a file over 8 MB';
  exception when check_violation then null; end;
  begin insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at)
    values (gen_random_uuid(), fotografer, gen_random_uuid(), repeat('6', 32), 'i', 'i2', 'i3', 1, 1, 1, now()); raise exception 'UNEXPECTED: a photo without an album';
  exception when foreign_key_violation then null; end;

  -- The numbers per album: shown photos, hidden ones, and the newest shown photo as the cover; deleted photos count nowhere.
  select * into stats from public.mw_photographer_album_stats() where album_id = album_day;
  if stats.photos <> 3 or stats.hidden <> 0 then raise exception 'three shown photos expected, got % and % hidden', stats.photos, stats.hidden; end if;
  if stats.cover_id <> photo3 then raise exception 'the cover is the newest shown photo'; end if;
  update public.mw_photographer_photos set hidden_at = now(), hidden_by = 'Admin Contoh' where id = photo3;
  select * into stats from public.mw_photographer_album_stats() where album_id = album_day;
  if stats.photos <> 2 or stats.hidden <> 1 then raise exception 'two shown and one hidden expected, got % and %', stats.photos, stats.hidden; end if;
  if stats.cover_id <> photo2 then raise exception 'a hidden photo is never the cover'; end if;
  update public.mw_photographer_photos set deleted_at = now(), deleted_by = 'Admin Contoh' where id = photo2;
  select * into stats from public.mw_photographer_album_stats() where album_id = album_day;
  if stats.photos <> 1 or stats.hidden <> 1 or stats.cover_id <> photo then raise exception 'a deleted photo counts nowhere, got % shown, % hidden', stats.photos, stats.hidden; end if;
  if exists (select 1 from public.mw_photographer_album_stats() where album_id = album) then raise exception 'an album without photos has no row'; end if;

  -- A photographer's photos stay apart from the participants' (no row shows in mw_photos).
  if exists (select 1 from public.mw_photos where id in (photo, photo2, photo3)) then raise exception 'photographer photos must not be in mw_photos'; end if;

  -- Deleting the session keeps the album (its session link goes); deleting a photographer takes albums and photos along.
  delete from public.mw_sessions where id = sesi_id;
  if not exists (select 1 from public.mw_photographer_albums where key = 'sesi:' || sesi_id and session_id is null) then raise exception 'the album stays when its session is deleted'; end if;
  delete from public.mw_photographers where id = fotografer;
  if exists (select 1 from public.mw_photographer_albums where photographer_id = fotografer) or exists (select 1 from public.mw_photographer_photos where photographer_id = fotografer) then raise exception 'albums and photos go with their photographer'; end if;
  if not exists (select 1 from public.mw_photographers where id = other) then raise exception 'the other photographer stays'; end if;

  -- Every foreign key starts an index (audit L1).
  if exists (
    select 1 from pg_constraint c
    where c.contype = 'f' and c.conrelid in ('public.mw_photographer_albums'::regclass, 'public.mw_photographer_photos'::regclass)
      and not exists (
        select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]
      )
  ) then raise exception 'a foreign key of the photographer tables has no index starting with it'; end if;
  raise notice 'PASS: Main WAM photographer tables hold their rules in the database';
end $$;
reset role;

set local role anon;
do $$
begin
  begin perform 1 from public.mw_photographers limit 1; raise exception 'UNEXPECTED: anon reads photographers';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.mw_photographer_albums limit 1; raise exception 'UNEXPECTED: anon reads albums';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.mw_photographer_photos limit 1; raise exception 'UNEXPECTED: anon reads photographer photos';
  exception when insufficient_privilege then null; end;
  begin perform * from public.mw_photographer_album_stats(); raise exception 'UNEXPECTED: anon runs the album numbers';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: photographer tables are server only for anon';
end $$;
reset role;

set local role authenticated;
do $$
begin
  begin perform 1 from public.mw_photographers limit 1; raise exception 'UNEXPECTED: a signed-in user reads photographers';
  exception when insufficient_privilege then null; end;
  begin insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at)
    values (gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), repeat('7', 32), 'a', 'b', 'c', 1, 1, 1, now()); raise exception 'UNEXPECTED: a signed-in user writes photographer photos';
  exception when insufficient_privilege then null; end;
  begin perform * from public.mw_photographer_album_stats(); raise exception 'UNEXPECTED: a signed-in user runs the album numbers';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS: photographer tables are server only for authenticated';
end $$;
reset role;
rollback;
