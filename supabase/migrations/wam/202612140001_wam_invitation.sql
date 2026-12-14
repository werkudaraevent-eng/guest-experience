-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Undangan ITAMxBOD 2026 (14 Des 2026): the invitation every person sees full-screen on opening WAM.
--   1. pw_sessions.invite marks the sessions that are invitations ("<Departemen> × BOD"); the person's
--      own invitation is the earliest of those they take part in (pw_session_participants).
--   2. pw_invite_rsvps keeps each person's answer for a session: hadir or izin (berhalangan). They may
--      change it. Checking in stays what it was: the tablet's face check-in (pw_attendance).
-- Server only, like every pw_* table. The code works before this runs (no invitation is shown).
--
-- ROLLBACK (by hand): drop table if exists public.pw_invite_rsvps; alter table public.pw_sessions drop column if exists invite;
begin;

alter table public.pw_sessions add column if not exists invite boolean not null default false;

create table if not exists public.pw_invite_rsvps (
  session_id uuid not null references public.pw_sessions (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  status text not null check (status in ('hadir', 'izin')),
  responded_at timestamptz not null default now(),
  -- One answer per person per session: answering again replaces it.
  primary key (session_id, employee_id)
);

alter table public.pw_invite_rsvps enable row level security;
revoke all on public.pw_invite_rsvps from public, anon, authenticated;
grant select, insert, update, delete on public.pw_invite_rsvps to service_role;

commit;
