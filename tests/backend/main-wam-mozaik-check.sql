-- Execute ONLY against the disposable PostgreSQL migration-check container.
-- Main WAM, Mozaik of every photo (migration 202612290070): which photos may be in it (Momen, the games' approved photos, the
-- photographers'; never one that is hidden, turned down or for a kelompok), their numbers (kept, freed, given out again, never
-- past the goal, never twice), a file that could not be read, the fingerprint, and that none of it is open to the public keys.
begin;
set local role service_role;
do $$
declare
  ani uuid; grp uuid; fotografer uuid; album uuid; momen uuid; bebas uuid; foto uuid; foto2 uuid;
  n integer; m1 text; m2 text; before integer; waiting jsonb; old timestamptz := now() - interval '1 hour';
begin
  delete from public.mw_mosaic_items;
  select count(*) into before from public.mw_mosaic_sources;
  insert into public.employees (full_name, nickname) values ('Ani Contoh Mozaik', 'Ani') returning id into ani;
  insert into public.mw_groups (number, name) values (93, 'Mozaik Uji') returning id into grp;
  insert into public.mw_photos (owner_id, client_id, audience, file_key, tile_key, size, width, height, created_at, visible_at)
    values (ani, gen_random_uuid(), 'semua', 'main-wam/momen/00000000-0000-4000-8000-0000000000b1.jpg', 'main-wam/momen/00000000-0000-4000-8000-0000000000b1-ubin.jpg', 1, 1, 1, old, old) returning id into momen;
  insert into public.mw_photos (owner_id, client_id, audience, group_id, file_key, tile_key, size, width, height, created_at, visible_at)
    values (ani, gen_random_uuid(), 'kelompok', grp, 'main-wam/momen/00000000-0000-4000-8000-0000000000b2.jpg', 'main-wam/momen/00000000-0000-4000-8000-0000000000b2-ubin.jpg', 1, 1, 1, old, old);
  insert into public.mw_free_photos (venue, group_id, employee_id, ride_name, ride_key, file_key, status, created_at)
    values ('bns', grp, ani, 'Wahana Uji', 'wahana uji', 'main-wam/bebas/uji-1.jpg', 'sah', old) returning id into bebas;
  insert into public.mw_free_photos (venue, group_id, employee_id, ride_name, ride_key, file_key, status, created_at)
    values ('bns', grp, ani, 'Wahana Tolak', 'wahana tolak', 'main-wam/bebas/uji-2.jpg', 'ditolak', old);
  insert into public.mw_photographers (name, token_hash, token_hint) values ('Rina Lensa Mozaik', repeat('e', 64), 'moza') returning id into fotografer;
  insert into public.mw_photographer_albums (photographer_id, key, kind, title) values (fotografer, 'umum', 'umum', 'Umum') returning id into album;
  insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at, created_at)
    values (gen_random_uuid(), fotografer, album, repeat('a', 16), 'b1', 'm1', 't1', 1, 3, 2, old, old) returning id into foto;
  insert into public.mw_photographer_photos (id, photographer_id, album_id, client_id, big_key, medium_key, thumb_key, size, width, height, taken_at, created_at)
    values (gen_random_uuid(), fotografer, album, repeat('b', 16), 'b2', 'm2', 't2', 1, 3, 2, now(), now()) returning id into foto2;

  select count(*) into n from public.mw_mosaic_sources;
  if n <> before + 4 then raise exception 'four photos may be in it, not %', n - before; end if;
  -- The newest one waits its 5 minutes.
  if exists (select 1 from public.mw_mosaic_pending(5000, 5000) p where p.source_id = foto2) then raise exception 'a photo of a moment ago is already due'; end if;
  if not public.mw_mosaic_sync(5000) then raise exception 'photos are waiting'; end if;

  -- In, with the lowest numbers; a file that could not be read has none; one not allowed or sent twice is left out.
  waiting := jsonb_build_array(
    jsonb_build_object('source', 'momen', 'source_id', momen, 'owner_id', ani, 'tile', 'QQ==', 'lum', 12),
    jsonb_build_object('source', 'bebas', 'source_id', bebas, 'owner_id', ani, 'tile', null, 'lum', 128),
    jsonb_build_object('source', 'fotografer', 'source_id', foto, 'owner_id', null, 'tile', 'QQ==', 'lum', 900),
    jsonb_build_object('source', 'bingo', 'source_id', gen_random_uuid(), 'owner_id', ani, 'tile', 'QQ==', 'lum', 1));
  if public.mw_mosaic_add(5000, waiting) <> 3 then raise exception 'three rows expected'; end if;
  if public.mw_mosaic_add(5000, waiting) <> 0 then raise exception 'a photo went in twice'; end if;
  if (select seq from public.mw_mosaic_items where source_id = momen) <> 0 or (select seq from public.mw_mosaic_items where source_id = foto) <> 1 then raise exception 'numbers 0 and 1 expected'; end if;
  if (select seq from public.mw_mosaic_items where source_id = bebas) is not null then raise exception 'an unread file got a number'; end if;
  if (select lum from public.mw_mosaic_items where source_id = foto) <> 255 then raise exception 'lightness stays within 0 to 255'; end if;
  if exists (select 1 from public.mw_mosaic_pending(5000, 5000) p where p.source_id in (momen, bebas, foto)) then raise exception 'a photo that is in is waiting again'; end if;
  m1 := public.mw_mosaic_mark();

  -- Hidden by panitia: out at the next look, its number free for the next photo; the other keeps its own.
  update public.mw_photos set status = 'disembunyikan' where id = momen;
  perform public.mw_mosaic_sync(5000);
  if exists (select 1 from public.mw_mosaic_items where source_id = momen) then raise exception 'a hidden photo stayed'; end if;
  m2 := public.mw_mosaic_mark();
  if m1 = m2 then raise exception 'the fingerprint did not change'; end if;
  perform public.mw_mosaic_add(5000, jsonb_build_array(jsonb_build_object('source', 'fotografer', 'source_id', foto2, 'owner_id', null, 'tile', 'QQ==', 'lum', 5)));
  if (select seq from public.mw_mosaic_items where source_id = foto2) <> 0 or (select seq from public.mw_mosaic_items where source_id = foto) <> 1 then raise exception 'the freed number was not given out'; end if;

  -- Full: nothing is waiting any more, and nothing is added past the goal.
  update public.mw_photos set status = 'tampil' where id = momen;
  if exists (select 1 from public.mw_mosaic_pending(2, 10)) or public.mw_mosaic_sync(2) then raise exception 'full, yet photos are waiting'; end if;
  if public.mw_mosaic_add(2, waiting) <> 0 then raise exception 'a photo went past the goal'; end if;
  -- A whole album hidden.
  update public.mw_photographer_albums set hidden_at = now() where id = album;
  perform public.mw_mosaic_sync(5000);
  if exists (select 1 from public.mw_mosaic_items where source = 'fotografer') then raise exception 'a hidden album stayed'; end if;
end $$;
reset role;

do $$
begin
  if has_table_privilege('anon', 'public.mw_mosaic_items', 'select') or has_table_privilege('authenticated', 'public.mw_mosaic_items', 'select')
    or has_table_privilege('anon', 'public.mw_mosaic_sources', 'select') or has_table_privilege('authenticated', 'public.mw_mosaic_sources', 'select')
    or has_function_privilege('anon', 'public.mw_mosaic_add(integer, jsonb)', 'execute') or has_function_privilege('authenticated', 'public.mw_mosaic_pending(integer, integer, integer)', 'execute')
    or has_function_privilege('anon', 'public.mw_mosaic_sync(integer, integer)', 'execute') or has_function_privilege('anon', 'public.mw_mosaic_mark()', 'execute')
    then raise exception 'the Mozaik is open to the public keys'; end if;
  if not (select relrowsecurity from pg_class where oid = 'public.mw_mosaic_items'::regclass) then raise exception 'RLS is off'; end if;
end $$;
rollback;
