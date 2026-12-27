-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, small points for reacting and commenting in Momen (owner, 27 Dec 2026):
--   mw_point_rules        three new numbers, set in Admin WAM 2026: points per reaction (default 2), per commented
--                         photo (default 5), and the most both give together in one day, WIB (default 30).
--   mw_point_entries      a new kind, `interaksi`: ONE row per person per day (ref `interaksi:<person>:<date>`), not
--                         one per tap, so the ledger every Klasemen and Misi page adds up stays short.
--   mw_refresh_interaction_points(person)
--                         works those rows out again from the reactions and comments that are there now (null: for
--                         everyone, after Admin changes the numbers). Taking a reaction back, or a comment hidden by
--                         panitia, therefore takes its points back, and nothing can be paid twice.
-- What counts: a reaction on someone else's photo; the first shown comment on each of someone else's photos.
-- Intern (Navigator WAM) earn no points, as with their Momen posts.
-- Order against the deploy: either order works; without this migration the app gives no points for these two.
-- Server only (service role): closed to anon and authenticated.
-- ROLLBACK (by hand): drop function public.mw_refresh_interaction_points(uuid);
--   delete from public.mw_point_entries where kind = 'interaksi';
--   restore mw_point_entries_kind_check to ('misi', 'manual', 'momen', 'gratitude', 'karbon');
--   alter table public.mw_point_rules drop column reaction_points, drop column comment_points, drop column interaction_daily_max.
begin;

alter table public.mw_point_rules add column if not exists reaction_points integer not null default 2 check (reaction_points between 0 and 100);
alter table public.mw_point_rules add column if not exists comment_points integer not null default 5 check (comment_points between 0 and 100);
alter table public.mw_point_rules add column if not exists interaction_daily_max integer not null default 30 check (interaction_daily_max between 0 and 1000);

alter table public.mw_point_entries drop constraint if exists mw_point_entries_kind_check;
alter table public.mw_point_entries add constraint mw_point_entries_kind_check check (kind in ('misi', 'manual', 'momen', 'gratitude', 'karbon', 'interaksi'));

create or replace function public.mw_refresh_interaction_points(p_person uuid default null)
returns void
language plpgsql
set search_path = public, pg_temp
as $$
begin
  -- Two taps at once wait for each other, so the later one counts both. Everyone at once waits for all of them.
  if p_person is null then
    perform pg_advisory_xact_lock(hashtext('mw_interaksi'));
  else
    perform pg_advisory_xact_lock_shared(hashtext('mw_interaksi'));
    perform pg_advisory_xact_lock(hashtext('mw_interaksi'), hashtext(p_person::text));
  end if;

  with rules as (
    select reaction_points, comment_points, interaction_daily_max from public.mw_point_rules where id
  ), acts as (
    select r.employee_id, r.created_at as at, rules.reaction_points as points
      from public.mw_photo_reactions r join public.mw_photos p on p.id = r.photo_id cross join rules
      where p.owner_id <> r.employee_id and (p_person is null or r.employee_id = p_person)
    union all
    select c.employee_id, min(c.created_at), rules.comment_points
      from public.mw_photo_comments c join public.mw_photos p on p.id = c.photo_id cross join rules
      where c.status = 'tampil' and p.owner_id <> c.employee_id and (p_person is null or c.employee_id = p_person)
      group by c.employee_id, c.photo_id, rules.comment_points
  ), days as (
    select a.employee_id, 'interaksi:' || a.employee_id || ':' || to_char(a.at at time zone 'Asia/Jakarta', 'YYYY-MM-DD') as ref,
        least(sum(a.points), (select interaction_daily_max from rules))::integer as points, max(a.at) as at
      from acts a join public.employees e on e.id = a.employee_id
      where a.points > 0 and lower(btrim(coalesce(e.position, ''))) !~ '^intern( |$)'
      group by 1, 2
  ), gone as (
    delete from public.mw_point_entries m
      where m.kind = 'interaksi' and (p_person is null or m.employee_id = p_person)
        and not exists (select 1 from days d where d.ref = m.ref and d.points > 0)
  )
  insert into public.mw_point_entries (employee_id, kind, ref, points, note, created_at)
    select employee_id, 'interaksi', ref, points, 'Reaksi dan komentar di Momen', at from days where points > 0
    on conflict (kind, ref) where ref is not null do update set points = excluded.points, created_at = excluded.created_at
      where (mw_point_entries.points, mw_point_entries.created_at) is distinct from (excluded.points, excluded.created_at);
end;
$$;
revoke all on function public.mw_refresh_interaction_points(uuid) from public, anon, authenticated;
grant execute on function public.mw_refresh_interaction_points(uuid) to service_role;

commit;
