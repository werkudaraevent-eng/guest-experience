-- LOCAL REVIEW ONLY: the owner applies this in the Supabase SQL Editor, after 202611160001.
-- Adds p_purpose to pw_save_booking so 'lain' bookings pass pw_booking_hours / pw_booking_order atomically inside INSERT/UPDATE.

begin;

drop function if exists public.pw_save_booking(uuid, uuid, text, text, timestamptz, timestamptz, uuid, uuid[], integer, text, text, text, text, uuid);
create function public.pw_save_booking(
  p_id uuid, p_room uuid, p_title text, p_description text, p_starts timestamptz, p_ends timestamptz,
  p_booked_by uuid, p_participants uuid[], p_max_per_day integer, p_place text default null,
  p_source text default 'wam', p_audience text default null, p_external_note text default null,
  p_created_by uuid default null, p_purpose text default 'wam'
) returns uuid
language plpgsql
set search_path = public, pg_temp
as $$
declare
  saved uuid;
  day date := (p_starts at time zone 'Asia/Jakarta')::date;
  outside_place text := case when p_room is null then nullif(btrim(coalesce(p_place, '')), '') end;
  note text := case when p_audience = 'eksternal' then nullif(btrim(coalesce(p_external_note, '')), '') end;
  purpose_val text := case when p_purpose = 'lain' then 'lain' else 'wam' end;
begin
  if p_room is null and outside_place is null then raise exception 'PLACE_MISSING'; end if;
  if p_room is not null and not exists (select 1 from pw_rooms where id = p_room and bookable) then raise exception 'ROOM_NOT_BOOKABLE'; end if;
  if p_audience = 'eksternal' and note is null then raise exception 'EXTERNAL_NOTE_MISSING'; end if;
  perform pg_advisory_xact_lock(hashtext('pw_booking:' || p_booked_by::text || ':' || day::text));
  if (select count(*) from pw_room_bookings
      where booked_by = p_booked_by and status = 'aktif' and id is distinct from p_id
        and (starts_at at time zone 'Asia/Jakarta')::date = day) >= p_max_per_day then
    raise exception 'BOOKING_DAILY_LIMIT';
  end if;
  if p_id is null then
    insert into pw_room_bookings (room_id, place, title, description, starts_at, ends_at, booked_by, source, audience, external_note, created_by, purpose)
    values (p_room, outside_place, btrim(p_title), btrim(p_description), p_starts, p_ends, p_booked_by, coalesce(p_source, 'wam'), coalesce(p_audience, 'internal'), note,
            nullif(p_created_by, p_booked_by), purpose_val)
    returning id into saved;
  else
    update pw_room_bookings
       set room_id = p_room, place = outside_place, title = btrim(p_title), description = btrim(p_description),
           starts_at = p_starts, ends_at = p_ends,
           audience = coalesce(p_audience, audience),
           external_note = case when p_audience is null then external_note else note end,
           purpose = coalesce(case when p_purpose in ('wam', 'lain') then p_purpose end, purpose),
           updated_at = now()
     where id = p_id and status = 'aktif'
    returning id into saved;
    if saved is null then raise exception 'NOT_FOUND'; end if;
    delete from pw_room_booking_participants where booking_id = saved;
  end if;
  insert into pw_room_booking_participants (booking_id, employee_id)
  select saved, person from unnest(array_append(p_participants, p_booked_by)) as person
  on conflict do nothing;
  return saved;
end $$;

revoke all on function public.pw_save_booking(uuid, uuid, text, text, timestamptz, timestamptz, uuid, uuid[], integer, text, text, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.pw_save_booking(uuid, uuid, text, text, timestamptz, timestamptz, uuid, uuid[], integer, text, text, text, text, uuid, text) to service_role;

commit;
