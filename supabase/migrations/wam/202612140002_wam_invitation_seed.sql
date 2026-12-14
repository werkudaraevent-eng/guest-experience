-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Undangan ITAMxBOD 2026: the 13 sessions of "Timeline ITAM: BOD x Departemen" (revised 14 Des 2026: 5 days, Sesi 1 at 09.30,
-- Sesi 2 at 13.30, Sesi 3 at 15.30, Takshaka alone on 22 Des), each "<Departemen> × BOD" in Vasuki, published in Pra WAM 2026 and
-- marked as invitations. A session's participants are the active people of that department; the BOD are the hosts and are not added.
-- ASSUMPTIONS to confirm before running (the timeline gives start times and department names only):
--   * every session lasts 2 hours (the "to_t" column below);
--   * "Executive Office" = employees.department 'Corporate' (CEO, Chief of Staff, MD);
--   * Human Resources / General Affair split the department 'Human Resources & General Affair' by position: titles starting
--     "Human Resources" go to HR, "General Affair" to GA; Daily Workers and the intern are in neither session.
-- Needs 202612140001. Run once: a session whose title already exists in the event is left alone. People with no session here
-- (the interns with no department, Daily Workers) get no invitation until Admin adds them to a session.
--
-- ROLLBACK (by hand): delete from public.pw_sessions where invite and event_id = (select id from public.pw_events where slug = 'pra-wam-2026');
begin;

with plan (day, from_t, to_t, dept, emp_dept, pos_like) as (values
  (date '2026-12-15', time '09:30', time '11:30', 'Human Resources', 'Human Resources & General Affair', 'Human Resources%'),
  (date '2026-12-15', time '13:30', time '15:30', 'General Affair', 'Human Resources & General Affair', 'General Affair%'),
  (date '2026-12-15', time '15:30', time '17:30', 'Art & Creative Support', 'Art & Creative Support', '%'),
  (date '2026-12-16', time '09:30', time '11:30', 'Sales & Marketing', 'Sales & Marketing', '%'),
  (date '2026-12-16', time '13:30', time '15:30', 'Accounting', 'Accounting', '%'),
  (date '2026-12-16', time '15:30', time '17:30', 'Strategic Sourcing', 'Strategic Sourcing', '%'),
  (date '2026-12-17', time '09:30', time '11:30', 'Corporate Finance Controller', 'Corporate Finance Controller', '%'),
  (date '2026-12-17', time '13:30', time '15:30', 'Business & Administrative Services', 'Business & Administrative Services', '%'),
  (date '2026-12-17', time '15:30', time '17:30', 'Maha Raja Pratama', 'Maha Raja Pratama', '%'),
  (date '2026-12-18', time '09:30', time '11:30', 'Business Operations', 'Business Operations', '%'),
  (date '2026-12-18', time '13:30', time '15:30', 'Center of Excellence', 'Center of Excellence', '%'),
  (date '2026-12-18', time '15:30', time '17:30', 'Executive Office', 'Corporate', '%'),
  (date '2026-12-22', time '09:30', time '11:30', 'Takshaka Experience', 'Takshaka Event & Experience', '%')
), event as (
  select id from public.pw_events where slug = 'pra-wam-2026'
), made as (
  insert into public.pw_sessions (event_id, title, kind, description, starts_at, ends_at, location, status, published_at, invite)
  select event.id, plan.dept || ' × BOD', 'acara', 'ITAMxBOD 2026 · A Journey to Tomorrow, Together',
    ((plan.day + plan.from_t) at time zone 'Asia/Jakarta'), ((plan.day + plan.to_t) at time zone 'Asia/Jakarta'),
    'Vasuki', 'terbit', now(), true
  from plan cross join event
  where not exists (select 1 from public.pw_sessions s where s.event_id = event.id and s.title = plan.dept || ' × BOD')
  returning id, title
)
insert into public.pw_session_participants (session_id, employee_id)
select made.id, e.id
from made
join plan on made.title = plan.dept || ' × BOD'
join public.employees e on e.active and e.department = plan.emp_dept and e.position like plan.pos_like
on conflict do nothing;

commit;
