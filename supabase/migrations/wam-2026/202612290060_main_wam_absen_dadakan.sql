-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, absen dadakan (owner, 29 Dec 2026): the panitia start a face check-in on the tablet for something that is
-- not in the rundown. It is a row of mw_sessions (mw_attendance points there) that never shows as a session:
--   mw_sessions.attendance_only  true: made on the tablet, only for its check-ins. Always a draft that takes attendance,
--                                so no participant, TV or Rundown live reads it (they leave drafts out).
-- Order against the deploy: before or after. Without the column the tablet offers the rundown's sessions only.
-- Safe to run again. Nothing existing is changed.
-- ROLLBACK (by hand; the ad-hoc sessions and their check-ins are lost):
--   delete from public.mw_sessions where attendance_only; alter table public.mw_sessions drop column attendance_only;
begin;

alter table public.mw_sessions add column if not exists attendance_only boolean not null default false;

alter table public.mw_sessions drop constraint if exists mw_sessions_attendance_only;
alter table public.mw_sessions add constraint mw_sessions_attendance_only
  check (not attendance_only or (status = 'draf' and uses_attendance and kind = 'sesi' and not required));

create index if not exists mw_sessions_attendance_only_idx on public.mw_sessions (starts_at) where attendance_only;

commit;

notify pgrst, 'reload schema';
