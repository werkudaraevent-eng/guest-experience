-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, Navigator WAM (owner's decision, 23 Dec 2026): Catatanku, a private note per session for a Navigator.
--   mw_navigator_notes    one note per person and session (up to 1000 characters), seen only by its writer.
-- Order against the deploy: either order works; before this runs the app shows "menunggu pembaruan sistem"
-- in place of the note field (src/lib/server/main-wam/navigator/notes.ts).
-- Server only (service role): closed to anon and authenticated.
-- ROLLBACK (by hand): drop table public.mw_navigator_notes;
begin;

create table if not exists public.mw_navigator_notes (
  employee_id uuid not null references public.employees (id) on delete cascade,
  session_id uuid not null references public.mw_sessions (id) on delete cascade,
  body text not null check (char_length(body) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (employee_id, session_id)
);
-- Every foreign key has an index led by it (audit L1): removing a session never scans the table.
create index if not exists mw_navigator_notes_session on public.mw_navigator_notes (session_id);

alter table public.mw_navigator_notes enable row level security;
revoke all on public.mw_navigator_notes from public, anon, authenticated;
grant select, insert, update, delete on public.mw_navigator_notes to service_role;

commit;
