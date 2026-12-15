-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Denah duduk ITAMxBOD 2026 (15 Des 2026): the panitia seats everyone, nobody picks their own chair.
--   pw_invite_seats: for one invitation session, which person sits in which chair (seat_no 0-31, in the
--   order the plan deals them: the head of the table, then the table's two sides from its south end,
--   then the round table, then the extra row) and in which role, named by position: bod, eo (Executive
--   Office), hod, sekretaris, or peserta. The room is one fixed room, so the chairs come from the code, not a table.
-- A person has one chair per session, a chair one person. Server only, like every pw_* table.
-- The code works before this runs: no seating plan is offered to the participants and the admin page says it waits.
--
-- ROLLBACK (by hand): drop table if exists public.pw_invite_seats;
begin;

create table if not exists public.pw_invite_seats (
  session_id uuid not null references public.pw_sessions (id) on delete cascade,
  seat_no integer not null check (seat_no between 0 and 31),
  employee_id uuid not null references public.employees (id) on delete cascade,
  role text not null default 'peserta' check (role in ('bod', 'eo', 'hod', 'sekretaris', 'peserta')),
  updated_at timestamptz not null default now(),
  primary key (session_id, seat_no),
  unique (session_id, employee_id)
);

alter table public.pw_invite_seats enable row level security;
revoke all on public.pw_invite_seats from public, anon, authenticated;
grant select, insert, update, delete on public.pw_invite_seats to service_role;

commit;
