-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, Monitoring (owner's decision, 26 Dec 2026): who opened a game, a vote or a Karaoke scoring last.
--   mw_game_openings      one row per game session, vote or performance: the last person who opened it, and when.
-- Order against the deploy: either order works; before this runs every game opens as usual and Monitoring says
-- "Pembuka tidak tercatat" (src/lib/server/main-wam/panitia/pembuka.ts).
-- `subject_id` has no foreign key: it is a row of mw_gts_sessions, mw_vote_sessions or mw_karaoke_battles, by `game`.
-- Server only (service role): closed to anon and authenticated.
-- ROLLBACK (by hand): drop table public.mw_game_openings;
begin;

create table if not exists public.mw_game_openings (
  game text not null check (game in ('guess-the-spot', 'vote', 'karaoke')),
  subject_id uuid not null,
  opened_by uuid references public.employees (id) on delete set null,
  opened_at timestamptz not null,
  primary key (game, subject_id)
);
-- Every foreign key has an index led by it (audit L1): removing a person never scans the table.
create index if not exists mw_game_openings_opened_by on public.mw_game_openings (opened_by);

alter table public.mw_game_openings enable row level security;
revoke all on public.mw_game_openings from public, anon, authenticated;
grant select, insert, update, delete on public.mw_game_openings to service_role;

commit;
