-- LOCAL REVIEW ONLY. Do not run against production without the owner's approval.
-- Main WAM (WAM 2026): an Instan becomes a tile of the Mozaik too (owner, 29 Dec 2026). Run after 202612280020. Safe to run again.
--
-- One function changes, no data: mw_mosaic_place no longer leaves Instan out. All else stands: only a photo that shows, for
-- everyone, at least 5 minutes old (an Instan taken back within its 5 seconds never gets in); a hidden photo loses its tile here
-- and a deleted one by the foreign key. Instan sent before this runs get their tile the next time the Mozaik is asked for.
--
-- Before it runs: the app works as it did; the Mozaik holds Timeline photos only.
--
-- ROLLBACK (by hand): run mw_mosaic_place of 202612280020 again, then
-- delete from mw_mosaic_tiles t using mw_photos p where p.id = t.photo_id and p.instan;
begin;

/* As in 202612280020, with Instan. */
create or replace function public.mw_mosaic_place(p_order integer[], p_min_age_seconds integer default 300)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_cells integer[];
  v_photos uuid[];
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext('mw_mosaic_place'));
  delete from public.mw_mosaic_tiles t using public.mw_photos p where p.id = t.photo_id and p.status = 'disembunyikan';
  select coalesce(array_agg(u.cell order by u.ord), '{}') into v_cells
    from unnest(p_order) with ordinality as u(cell, ord)
    where u.cell between 0 and 6399 and not exists (select 1 from public.mw_mosaic_tiles t where t.tile = u.cell);
  if cardinality(v_cells) = 0 then return 0; end if;
  select coalesce(array_agg(s.id order by s.visible_at, s.id), '{}') into v_photos from (
    select p.id, p.visible_at from public.mw_photos p
    where p.status = 'tampil' and p.audience = 'semua' and p.tile_key is not null
      and p.visible_at <= now() - make_interval(secs => greatest(p_min_age_seconds, 0))
      and not exists (select 1 from public.mw_mosaic_tiles t where t.photo_id = p.id)
    order by p.visible_at, p.id
    limit cardinality(v_cells)
  ) s;
  v_count := least(cardinality(v_cells), cardinality(v_photos));
  if v_count = 0 then return 0; end if;
  insert into public.mw_mosaic_tiles (tile, photo_id) select v_cells[i], v_photos[i] from generate_series(1, v_count) as i;
  return v_count;
end;
$$;

revoke all on function public.mw_mosaic_place(integer[], integer) from public, anon, authenticated;
grant execute on function public.mw_mosaic_place(integer[], integer) to service_role;

commit;
