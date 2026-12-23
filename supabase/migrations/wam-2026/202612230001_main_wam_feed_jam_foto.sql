-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, Momen Timeline ordered by the time the photo was taken (owner's decision, 23 Dec 2026).
--   mw_photo_feed_taken  same arguments and columns as mw_photo_feed (202611240001). The stack ("p_unseen", Instan) is
--                        unchanged: newest shown first. Every other list (Timeline, Galeri, per session) is ordered by
--                        taken_at, and the cursor (p_cursor_at, p_cursor_id) is a (taken_at, id) pair.
-- Order against the deploy: either order works. The app calls mw_photo_feed_taken and falls back to mw_photo_feed
-- (visible_at order) while this file has not run.
-- Server only (service role): closed to anon and authenticated.
-- ROLLBACK (by hand): drop function public.mw_photo_feed_taken(uuid, uuid, text, uuid, boolean, boolean, timestamptz, uuid, boolean, text, integer);
begin;

create or replace function public.mw_photo_feed_taken(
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
  if p_view not in ('semua', 'kelompok', 'saya') then raise exception 'MW_FEED_VIEW'; end if;
  if p_direction not in ('older', 'older_incl', 'newer') then raise exception 'MW_FEED_DIRECTION'; end if;
  if coalesce(p_unseen, false) then
    -- The stack keeps its own order (mw_photo_feed).
    return query select * from public.mw_photo_feed(p_viewer, p_group, p_view, p_session, p_umum, p_unseen, p_cursor_at, p_cursor_id, p_cursor_rest, p_direction, p_limit);
  elsif p_direction = 'newer' then
    return query
      select p.id, p.owner_id, p.audience, p.group_id, p.session_id, p.width, p.height, p.taken_at, p.visible_at, p.status, p.file_key, p.thumb_key,
        public.mw_photo_reactions(p.id, p_viewer),
        exists (select 1 from public.mw_photo_seen s where s.employee_id = p_viewer and s.photo_id = p.id),
        count(*) over ()
      from public.mw_photos_for(p_viewer, p_group, p_view) p
      where (p_session is null and not coalesce(p_umum, false) or coalesce(p_umum, false) and p.session_id is null or p.session_id = p_session)
        and p_cursor_at is not null and (p.taken_at, p.id) > (p_cursor_at, p_cursor_id)
      order by p.taken_at, p.id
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
          or p_direction = 'older' and (p.taken_at, p.id) < (p_cursor_at, p_cursor_id)
          or p_direction = 'older_incl' and (p.taken_at, p.id) <= (p_cursor_at, p_cursor_id))
      order by p.taken_at desc, p.id desc
      limit v_limit;
  end if;
end;
$$;

revoke all on function public.mw_photo_feed_taken(uuid, uuid, text, uuid, boolean, boolean, timestamptz, uuid, boolean, text, integer) from public, anon, authenticated;
grant execute on function public.mw_photo_feed_taken(uuid, uuid, text, uuid, boolean, boolean, timestamptz, uuid, boolean, text, integer) to service_role;

commit;
