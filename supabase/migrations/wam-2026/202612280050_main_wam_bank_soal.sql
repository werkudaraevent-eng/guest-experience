-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, more questions than levels in Guess the Spot and Guess the Person (owner, 28 Dec 2026: "nanti tiap orang
-- soalnya di acak jadi tiap kursi nanti beda agar tidak ada yang nyontek"):
--   mw_gts_bank               the questions of a game besides the ones in its slots. `hard`: drawn by the boards from
--                             6 x 6; otherwise by the 4 x 4 and 5 x 5 ones. The app picks each person's by their seat.
--   mw_gts_attempts.spot_id   the question a person started a level with, so it stays theirs when the bank changes.
--                             A question that was played cannot be deleted, only switched off (Admin says so).
-- Order against the deploy: either order works; without this migration the app shuffles the photos of the slots only.
-- Server only (service role): closed to anon and authenticated.
-- ROLLBACK (by hand): drop table public.mw_gts_bank; alter table public.mw_gts_attempts drop column spot_id;
begin;

create table if not exists public.mw_gts_bank (
  session_id uuid not null references public.mw_gts_sessions(id) on delete cascade,
  spot_id uuid not null references public.mw_gts_spots(id) on delete cascade,
  hard boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (session_id, spot_id)
);
create index if not exists mw_gts_bank_spot_idx on public.mw_gts_bank (spot_id);

alter table public.mw_gts_attempts add column if not exists spot_id uuid references public.mw_gts_spots(id);
create index if not exists mw_gts_attempts_spot_idx on public.mw_gts_attempts (spot_id);

alter table public.mw_gts_bank enable row level security;
revoke all on public.mw_gts_bank from public, anon, authenticated;
grant select, insert, update, delete on public.mw_gts_bank to service_role;

commit;
