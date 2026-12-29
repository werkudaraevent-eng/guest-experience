-- LOCAL REVIEW ONLY. Do not run against production without the owner's approval.
-- Main WAM (WAM 2026): the Mozaik takes every photo of the event (owner, 29 Dec 2026), up to 2,016 of them: Momen (Timeline,
-- Instan, photo missions), the games' approved photos (BNS, Jatim Park 1, rides outside the list) and the photographers' photos in
-- Galeri, tab Acara. Needs 202611200201, 202612060001, 202612190003 and 202612290040. Safe to run again.
--   mw_mosaic_sources  view: every photo that may be in the Mozaik now (shown, approved, not hidden), with its file.
--   mw_mosaic_items    one row per photo in it: its number (seq, kept while it is in; a freed number is given out again), a
--                      64 px copy as base64 JPEG (made by the app) and how light it is. seq null: its file could not be read.
--   mw_mosaic_sync     takes out what is no longer in the view; answers whether photos are waiting.
--   mw_mosaic_pending  the next photos waiting, oldest first.   mw_mosaic_add  puts them in.   mw_mosaic_mark  fingerprint (ETag).
-- Never in it: face photos for absen, profile photos, photos turned down or hidden by panitia.
-- Before it runs: the app works as it did, with mw_mosaic_tiles. That table is left as it is and is no longer read afterwards.
-- ROLLBACK (by hand): drop function mw_mosaic_mark(), mw_mosaic_add(integer, jsonb), mw_mosaic_pending(integer, integer, integer),
--   mw_mosaic_sync(integer, integer); drop table mw_mosaic_items; drop view mw_mosaic_sources;
begin;

create or replace view public.mw_mosaic_sources with (security_invoker = true) as
  select 'momen'::text as source, p.id as source_id, p.owner_id, p.tile_key as file_key, p.visible_at as shown_at
    from public.mw_photos p where p.status = 'tampil' and p.audience = 'semua' and p.tile_key is not null
  union all
  select 'bingo', b.id, b.employee_id, b.file_key, coalesce(b.reviewed_at, b.created_at)
    from public.mw_bingo_submissions b where b.status = 'sah' and b.file_key is not null
  union all
  select 'wahana', w.id, w.employee_id, w.file_key, w.created_at
    from public.mw_wahana_submissions w where w.status = 'sah' and w.file_key is not null
  union all
  select 'bebas', f.id, f.employee_id, f.file_key, coalesce(f.reviewed_at, f.created_at)
    from public.mw_free_photos f where f.status = 'sah'
  union all
  select 'fotografer', g.id, null::uuid, g.thumb_key, g.created_at
    from public.mw_photographer_photos g join public.mw_photographer_albums a on a.id = g.album_id
    where g.hidden_at is null and g.deleted_at is null and a.hidden_at is null and a.deleted_at is null;

create table if not exists public.mw_mosaic_items (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('momen', 'bingo', 'wahana', 'bebas', 'fotografer')),
  source_id uuid not null,
  owner_id uuid references public.employees (id) on delete cascade,
  seq integer unique check (seq >= 0),
  tile text check (char_length(tile) <= 20000),
  lum smallint not null default 128 check (lum between 0 and 255),
  created_at timestamptz not null default now(),
  unique (source, source_id),
  constraint mw_mosaic_items_tile check ((seq is null) = (tile is null))
);
create index if not exists mw_mosaic_items_owner on public.mw_mosaic_items (owner_id);
alter table public.mw_mosaic_items enable row level security;

create or replace function public.mw_mosaic_pending(p_goal integer, p_limit integer, p_min_age_seconds integer default 300)
returns table (source text, source_id uuid, owner_id uuid, file_key text)
language sql stable
set search_path = public
as $$
  select s.source, s.source_id, s.owner_id, s.file_key
  from public.mw_mosaic_sources s
  where s.shown_at <= now() - make_interval(secs => greatest(p_min_age_seconds, 0))
    and not exists (select 1 from public.mw_mosaic_items i where i.source = s.source and i.source_id = s.source_id)
  order by s.shown_at, s.source_id
  limit greatest(0, least(p_limit, p_goal - (select count(*) from public.mw_mosaic_items where seq is not null)::integer))
$$;

create or replace function public.mw_mosaic_sync(p_goal integer, p_min_age_seconds integer default 300)
returns boolean
language plpgsql
set search_path = public
as $$
begin
  delete from public.mw_mosaic_items i
    where not exists (select 1 from public.mw_mosaic_sources s where s.source = i.source and s.source_id = i.source_id);
  return exists (select 1 from public.mw_mosaic_pending(p_goal, 1, p_min_age_seconds));
end;
$$;

/* p_items: [{source, source_id, owner_id, tile, lum}]; tile null = the file could not be read (kept without a number, so it is not
   tried for ever). Serialised, so two servers at once never give a number twice; a photo already in stays as it is. */
create or replace function public.mw_mosaic_add(p_goal integer, p_items jsonb)
returns integer
language plpgsql
set search_path = public
as $$
declare
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext('mw_mosaic_add'));
  with given as (
    select x.source, x.source_id, x.owner_id, x.tile, x.lum, row_number() over (partition by x.tile is null order by x.ord) as n
    from rows from (jsonb_to_recordset(p_items) as (source text, source_id uuid, owner_id uuid, tile text, lum integer)) with ordinality as x(source, source_id, owner_id, tile, lum, ord)
    -- Still allowed now, and not in yet.
    where exists (select 1 from public.mw_mosaic_sources s where s.source = x.source and s.source_id = x.source_id)
      and not exists (select 1 from public.mw_mosaic_items i where i.source = x.source and i.source_id = x.source_id)
  ), free as (
    select g.seq, row_number() over (order by g.seq) as n
    from generate_series(0, p_goal - 1) as g(seq)
    where not exists (select 1 from public.mw_mosaic_items i where i.seq = g.seq)
  )
  insert into public.mw_mosaic_items (source, source_id, owner_id, seq, tile, lum)
  select given.source, given.source_id, given.owner_id, free.seq, given.tile, least(255, greatest(0, coalesce(given.lum, 128)))
  from given left join free on given.tile is not null and free.n = given.n
  where given.tile is null or free.seq is not null
  on conflict (source, source_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.mw_mosaic_mark()
returns text
language sql stable
set search_path = public
as $$
  select md5(coalesce(string_agg(seq::text || ':' || id::text, ',' order by seq), '')) from public.mw_mosaic_items where seq is not null
$$;

revoke all on public.mw_mosaic_sources, public.mw_mosaic_items from public, anon, authenticated;
grant select on public.mw_mosaic_sources to service_role;
grant select, insert, update, delete on public.mw_mosaic_items to service_role;
revoke all on function public.mw_mosaic_pending(integer, integer, integer), public.mw_mosaic_sync(integer, integer), public.mw_mosaic_add(integer, jsonb), public.mw_mosaic_mark() from public, anon, authenticated;
grant execute on function public.mw_mosaic_pending(integer, integer, integer), public.mw_mosaic_sync(integer, integer), public.mw_mosaic_add(integer, jsonb), public.mw_mosaic_mark() to service_role;

commit;

notify pgrst, 'reload schema';
