-- LOCAL REVIEW ONLY. Do not run against production without the owner's approval.
-- Main WAM (WAM 2026): Instan has photos of its own (owner, 28 Dec 2026). Run after 202611200201, 202611210001,
-- 202611230001, 202611240001 and 202612230001. Safe to run again.
--
-- A photo is either a Timeline post (instan = false: every photo so far) or an Instan (instan = true). mw_photos_for is
-- where the two part: 'semua' and 'kelompok' no longer hold an Instan, the new view 'instan' holds nothing else, and
-- 'saya' (Fotoku) keeps both. So the Timeline, its counts, Beranda's "N foto baru" and the sessions' photo counts leave
-- Instan out by themselves. The Mozaik takes no Instan either. Reactions, reports and moderation work on both.
-- The 5 minutes between two Instan of one person are the app's (momen/instan.ts).
--
-- Before it runs: the Timeline works as it did; Instan says it waits for an update and its photos are not taken.
--
-- ROLLBACK (by hand): run again mw_photos_for and mw_mosaic_place of 202611200201, mw_photo_react of 202611210001,
-- mw_photo_reactors of 202611230001 and mw_photo_feed of 202611240001; then
-- drop index mw_photos_instan; alter table mw_photos drop column instan (Instan photos then show in the Timeline).
begin;

alter table public.mw_photos add column if not exists instan boolean not null default false;
create index if not exists mw_photos_instan on public.mw_photos (owner_id, created_at desc) where instan;

/* As in 202611200201, with the view 'instan'; 'semua' and 'kelompok' are the Timeline's photos only. */
create or replace function public.mw_photos_for(p_viewer uuid, p_group uuid, p_view text)
returns setof public.mw_photos
language sql stable
as $$
  select p.* from public.mw_photos p
  where case p_view
      when 'saya' then p.owner_id = p_viewer
      when 'instan' then p.instan and p.status = 'tampil' and p.audience = 'semua'
      when 'kelompok' then not p.instan and p.status = 'tampil' and p_group is not null and (
        (p.audience = 'kelompok' and p.group_id = p_group)
        or (p.audience = 'semua' and exists (select 1 from public.mw_group_members m where m.group_id = p_group and m.employee_id = p.owner_id)))
      else not p.instan and p.status = 'tampil' and p.audience = 'semua'
    end
    and (p.owner_id = p_viewer or p.visible_at <= now())
    and (p.owner_id = p_viewer or not exists (
      select 1 from public.mw_photo_reports r where r.photo_id = p.id and r.reporter_id = p_viewer and r.unhidden_at is null))
$$;

/* As in 202611240001; the view 'instan' is taken too. */
create or replace function public.mw_photo_feed(
  p_viewer uuid, p_group uuid, p_view text, p_session uuid, p_umum boolean, p_unseen boolean,
  p_cursor_at timestamptz, p_cursor_id uuid, p_cursor_rest boolean, p_direction text, p_limit integer
)
returns table (
  id uuid, owner_id uuid, audience text, group_id uuid, session_id uuid, width integer, height integer,
  taken_at timestamptz, visible_at timestamptz, status text, file_key text, thumb_key text,
  reactions jsonb, seen boolean, total bigint
)
language plpgsql stable
set search_path = public
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 60);
begin
  if p_view not in ('semua', 'kelompok', 'saya', 'instan') then raise exception 'MW_FEED_VIEW'; end if;
  if p_direction not in ('older', 'older_incl', 'newer') then raise exception 'MW_FEED_DIRECTION'; end if;
  if coalesce(p_unseen, false) and p_direction <> 'older' then raise exception 'MW_FEED_DIRECTION'; end if;
  if coalesce(p_unseen, false) then
    return query
      with base as (
        select p.*, (p.owner_id = p_viewer) as is_own
        from public.mw_photos_for(p_viewer, p_group, p_view) p
        where (p_session is null and not coalesce(p_umum, false) or coalesce(p_umum, false) and p.session_id is null or p.session_id = p_session)
          and not exists (select 1 from public.mw_photo_seen s where s.employee_id = p_viewer and s.photo_id = p.id)
      ), after as (
        select b.* from base b
        where p_cursor_at is null
          or b.is_own < coalesce(p_cursor_rest, false)
          or b.is_own = coalesce(p_cursor_rest, false) and (b.visible_at, b.id) < (p_cursor_at, p_cursor_id)
      )
      select a.id, a.owner_id, a.audience, a.group_id, a.session_id, a.width, a.height, a.taken_at, a.visible_at, a.status, a.file_key, a.thumb_key,
        public.mw_photo_reactions(a.id, p_viewer),
        false,
        (select count(*) from after)
      from after a
      order by a.is_own desc, a.visible_at desc, a.id desc
      limit v_limit;
  elsif p_direction = 'newer' then
    return query
      select p.id, p.owner_id, p.audience, p.group_id, p.session_id, p.width, p.height, p.taken_at, p.visible_at, p.status, p.file_key, p.thumb_key,
        public.mw_photo_reactions(p.id, p_viewer),
        exists (select 1 from public.mw_photo_seen s where s.employee_id = p_viewer and s.photo_id = p.id),
        count(*) over ()
      from public.mw_photos_for(p_viewer, p_group, p_view) p
      where (p_session is null and not coalesce(p_umum, false) or coalesce(p_umum, false) and p.session_id is null or p.session_id = p_session)
        and p_cursor_at is not null and (p.visible_at, p.id) > (p_cursor_at, p_cursor_id)
      order by p.visible_at, p.id
      limit v_limit;
  else
    return query
      select p.id, p.owner_id, p.audience, p.group_id, p.session_id, p.width, p.height, p.taken_at, p.visible_at, p.status, p.file_key, p.thumb_key,
        public.mw_photo_reactions(p.id, p_viewer),
        exists (select 1 from public.mw_photo_seen s where s.employee_id = p_viewer and s.photo_id = p.id),
        count(*) over ()
      from public.mw_photos_for(p_viewer, p_group, p_view) p
      where (p_session is null and not coalesce(p_umum, false) or coalesce(p_umum, false) and p.session_id is null or p.session_id = p_session)
        and (p_cursor_at is null
          or p_direction = 'older' and (p.visible_at, p.id) < (p_cursor_at, p_cursor_id)
          or p_direction = 'older_incl' and (p.visible_at, p.id) <= (p_cursor_at, p_cursor_id))
      order by p.visible_at desc, p.id desc
      limit v_limit;
  end if;
end;
$$;

/* As in 202611210001; an Instan the viewer sees takes reactions too. */
create or replace function public.mw_photo_react(p_photo uuid, p_viewer uuid, p_group uuid, p_emoji text)
returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_owner uuid;
begin
  select p.owner_id into v_owner from public.mw_photos p where p.id = p_photo;
  if not found then raise exception 'MW_PHOTO_NOT_FOUND'; end if;
  if p_emoji is null then
    delete from public.mw_photo_reactions where photo_id = p_photo and employee_id = p_viewer;
  else
    if v_owner = p_viewer then raise exception 'MW_PHOTO_OWN'; end if;
    if not exists (select 1 from public.mw_photos_for(p_viewer, p_group, 'semua') s where s.id = p_photo)
      and not exists (select 1 from public.mw_photos_for(p_viewer, p_group, 'instan') s where s.id = p_photo) then raise exception 'MW_PHOTO_NOT_FOUND'; end if;
    insert into public.mw_photo_reactions as r (photo_id, employee_id, emoji) values (p_photo, p_viewer, p_emoji)
      on conflict (photo_id, employee_id) do update set emoji = excluded.emoji, created_at = now();
  end if;
  return public.mw_photo_reactions(p_photo, p_viewer);
end;
$$;

/* As in 202611230001; who reacted to an Instan too. */
create or replace function public.mw_photo_reactors(p_photo uuid, p_viewer uuid)
returns table (employee_id uuid, emoji text, created_at timestamptz)
language sql stable
set search_path = public
as $$
  select x.employee_id, x.emoji, x.created_at
  from public.mw_photo_reactions x
  where x.photo_id = p_photo
    and (exists (select 1 from public.mw_photos_for(p_viewer, null, 'semua') s where s.id = p_photo)
      or exists (select 1 from public.mw_photos_for(p_viewer, null, 'instan') s where s.id = p_photo)
      or exists (select 1 from public.mw_photos_for(p_viewer, null, 'saya') s where s.id = p_photo))
  order by x.created_at desc, x.employee_id
$$;

/* As in 202611200201; an Instan never becomes a tile. */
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
    where p.status = 'tampil' and p.audience = 'semua' and not p.instan and p.tile_key is not null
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

revoke all on function public.mw_photos_for(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.mw_photo_feed(uuid, uuid, text, uuid, boolean, boolean, timestamptz, uuid, boolean, text, integer) from public, anon, authenticated;
revoke all on function public.mw_photo_react(uuid, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.mw_photo_reactors(uuid, uuid) from public, anon, authenticated;
revoke all on function public.mw_mosaic_place(integer[], integer) from public, anon, authenticated;
grant execute on function public.mw_photos_for(uuid, uuid, text) to service_role;
grant execute on function public.mw_photo_feed(uuid, uuid, text, uuid, boolean, boolean, timestamptz, uuid, boolean, text, integer) to service_role;
grant execute on function public.mw_photo_react(uuid, uuid, uuid, text) to service_role;
grant execute on function public.mw_photo_reactors(uuid, uuid) to service_role;
grant execute on function public.mw_mosaic_place(integer[], integer) to service_role;

commit;
