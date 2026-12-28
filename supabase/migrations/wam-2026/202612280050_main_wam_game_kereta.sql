-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, the two games in the train (owner, 28 Dec 2026): other questions for every seat, Guess the Person from
-- clues, a word about when to play instead of a clock, and a game that opens by itself.
--   mw_gts_bank               the questions of a game besides the ones in its slots. `hard` (Guess the Spot): drawn by
--                             the boards from 6 x 6; otherwise by the 4 x 4 and 5 x 5 ones. The app picks each person's by seat.
--   mw_gts_attempts.spot_id   the question a person started a level with, so it stays theirs when the bank changes.
--                             A question that was played cannot be deleted, only switched off (Admin says so).
--   mw_gts_attempts.clues     Guess the Person: how many clues this person has opened (100 points at 1, 20 less each).
--   mw_gts_spots.clues        Guess the Person: the five clues about a colleague, [{"text": "...", "image_key": "..." or null}].
--   mw_gts_sessions.auto_open_at  the game opens by itself from then on; null: the panitia open it.
--   mw_gts_sessions.play_note     what participants read about when to play; empty: the app's own words.
--   mw_guides aturan-game         the two games as they are now; only the old sentence is replaced, whatever else Admin wrote stays.
-- Order against the deploy: either order works. Without this migration the app shuffles the photos of the slots, and
-- Guess the Person has nobody to guess, because the clues live here.
-- Server only (service role): closed to anon and authenticated.
-- ROLLBACK (by hand): drop table public.mw_gts_bank; alter table public.mw_gts_attempts drop column spot_id, drop column clues;
--   alter table public.mw_gts_spots drop column clues; alter table public.mw_gts_sessions drop column auto_open_at, drop column play_note;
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
alter table public.mw_gts_attempts add column if not exists clues smallint not null default 1 check (clues between 1 and 5);

alter table public.mw_gts_spots add column if not exists clues jsonb not null default '[]'::jsonb check (jsonb_typeof(clues) = 'array');

alter table public.mw_gts_sessions add column if not exists auto_open_at timestamptz;
alter table public.mw_gts_sessions add column if not exists play_note text not null default '' check (char_length(play_note) <= 120);

alter table public.mw_gts_bank enable row level security;
revoke all on public.mw_gts_bank from public, anon, authenticated;
grant select, insert, update, delete on public.mw_gts_bank to service_role;

update public.mw_guides
set body = replace(body,
  'Guess the Spot (di kereta): susun potongan foto, lalu tebak lokasinya di Batu. Makin cepat selesai, makin besar poin. Ada 2 sesi, 5 level per sesi.',
  E'Guess the Spot (di kereta, awal perjalanan): susun potongan foto, lalu tebak lokasinya di Batu. Makin cepat selesai, makin besar poin.\n\nGuess the Person (di kereta, tengah perjalanan): tebak rekanmu dari lima clue, lalu ketik namanya. Makin sedikit clue yang dibuka, makin besar poin.')
where slug = 'aturan-game' and body like '%Ada 2 sesi, 5 level per sesi.%';

commit;
