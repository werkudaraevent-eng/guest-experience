-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, fair points in Momen (owner, 31 Dec 2026: posting stays free, points follow the quality and shrink with the count):
--   mw_point_rules   momen_people_points     a good Timeline post with someone's face in it (default 30; a good one without: momen_points)
--                    momen_doubt_points      a post the AI has doubts about (default 5)
--                    interaction_half_until  reaction and comment points of one day (WIB) count in full up to interaction_daily_max
--                                            (30), by half up to this number (90), by a tenth above it. Not more than
--                                            interaction_daily_max: the day simply ends there, as before.
--                    fair_since              when this ran. What came before is counted as it was: points already given never shrink.
--   mw_post_checks   has_face      whether the AI saw a face (yes or no only: never whose)
--                    bonus_points  the gratitude bonus of a doubted post, kept until the panitia call it fine
--   mw_refresh_interaction_points   the scale above, and what earns nothing from fair_since on (it stays visible):
--                    a reaction after ten others within one minute; a comment of fewer than 3 letters; the same words on a
--                    fourth and later photo that day.
-- The last statement works everyone's reaction and comment points out again: the day it runs is on the new scale for all, so
-- nobody has to react first. No day before it changes.
-- Order against the deploy: before or after. Without it the app gives points as before. Safe to run again.
-- ROLLBACK (by hand): run the function of 202612270020 again, then select public.mw_refresh_interaction_points(null);
--   alter table public.mw_point_rules drop column momen_people_points, drop column momen_doubt_points,
--     drop column interaction_half_until, drop column fair_since;
--   alter table public.mw_post_checks drop column has_face, drop column bonus_points.
begin;

alter table public.mw_point_rules add column if not exists momen_people_points integer not null default 30 check (momen_people_points between 0 and 1000);
alter table public.mw_point_rules add column if not exists momen_doubt_points integer not null default 5 check (momen_doubt_points between 0 and 1000);
alter table public.mw_point_rules add column if not exists interaction_half_until integer not null default 90 check (interaction_half_until between 0 and 1000);
alter table public.mw_point_rules add column if not exists fair_since timestamptz not null default now();

alter table public.mw_post_checks add column if not exists has_face boolean;
alter table public.mw_post_checks add column if not exists bonus_points integer check (bonus_points between 0 and 1000);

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
    select reaction_points, comment_points, interaction_daily_max as whole, interaction_half_until as half, fair_since from public.mw_point_rules where id
  ), reactions as (
    select r.employee_id, r.created_at as at,
        count(*) over (partition by r.employee_id order by r.created_at range between interval '1 minute' preceding and current row) as within_minute
      from public.mw_photo_reactions r join public.mw_photos p on p.id = r.photo_id
      where p.owner_id <> r.employee_id and (p_person is null or r.employee_id = p_person)
  ), words as (
    -- The same words on one photo are one comment.
    select c.employee_id, c.photo_id, lower(regexp_replace(c.body, '[^[:alpha:]]', '', 'g')) as letters, min(c.created_at) as at
      from public.mw_photo_comments c join public.mw_photos p on p.id = c.photo_id
      where c.status = 'tampil' and p.owner_id <> c.employee_id and (p_person is null or c.employee_id = p_person)
      group by 1, 2, 3
  ), comments as (
    select w.*, row_number() over (partition by w.employee_id, w.letters, (w.at at time zone 'Asia/Jakarta')::date, w.at >= rules.fair_since order by w.at, w.photo_id) as nth
      from words w cross join rules
  ), acts as (
    select r.employee_id, r.at, rules.reaction_points as points
      from reactions r cross join rules
      where r.at < rules.fair_since or r.within_minute <= 10
    union all
    select c.employee_id, min(c.at), rules.comment_points
      from comments c cross join rules
      where c.at < rules.fair_since or (char_length(c.letters) >= 3 and c.nth <= 3)
      group by c.employee_id, c.photo_id, rules.comment_points
  ), sums as (
    select a.employee_id, (a.at at time zone 'Asia/Jakarta')::date as date, sum(a.points)::integer as earned, max(a.at) as at
      from acts a join public.employees e on e.id = a.employee_id
      where a.points > 0 and lower(btrim(coalesce(e.position, ''))) !~ '^intern( |$)'
      group by 1, 2
  ), days as (
    select s.employee_id, 'interaksi:' || s.employee_id || ':' || to_char(s.date, 'YYYY-MM-DD') as ref, s.at,
        least(s.earned, rules.whole)
          + case when rules.whole > 0 and rules.half > rules.whole and s.date >= (rules.fair_since at time zone 'Asia/Jakarta')::date
              then greatest(least(s.earned, rules.half) - rules.whole, 0) / 2 + greatest(s.earned - rules.half, 0) / 10
              else 0 end as points
      from sums s cross join rules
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

select public.mw_refresh_interaction_points(null);

commit;
