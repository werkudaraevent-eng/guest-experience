-- LOCAL REVIEW ONLY — pemilik yang menjalankan di Supabase SQL Editor.
-- WAM 2026: 4 game (Guess the Spot, Night Bingo, Karaoke Battle 9aj, Wahana JTP1),
-- Vote umum, Award Night / Klasemen, Undangan Award Night, dan ekspor poin WLM.

-- 1. Guess the Spot
create table if not exists public.mw_gts_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  sort integer not null default 0,
  status text not null default 'belum' check (status in ('belum', 'dibuka', 'selesai')),
  opens_at timestamptz,
  closes_at timestamptz,
  single_guess boolean not null default true
);

create table if not exists public.mw_gts_spots (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image_key text,
  distractors jsonb not null default '[]'::jsonb,
  active boolean not null default true
);

create table if not exists public.mw_gts_slots (
  session_id uuid not null references public.mw_gts_sessions(id) on delete cascade,
  level integer not null check (level between 1 and 5),
  spot_id uuid references public.mw_gts_spots(id) on delete set null,
  grid_size integer not null check (grid_size in (4, 5, 6, 7, 8)),
  target_sec integer not null check (target_sec > 0),
  points_fast integer not null default 45,
  points_slow integer not null default 27,
  guess_bonus integer not null default 50,
  primary key (session_id, level)
);

create index if not exists mw_gts_slots_spot_idx on public.mw_gts_slots (spot_id);

create table if not exists public.mw_gts_attempts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.mw_gts_sessions(id) on delete cascade,
  level integer not null check (level between 1 and 5),
  employee_id uuid not null references public.employees(id) on delete cascade,
  group_id uuid references public.mw_groups(id) on delete set null,
  duration_sec integer not null default 0,
  guessed_spot text,
  guess_correct boolean not null default false,
  points integer not null default 0,
  created_at timestamptz not null default now(),
  unique (session_id, level, employee_id)
);

create index if not exists mw_gts_attempts_employee_idx on public.mw_gts_attempts (employee_id);
create index if not exists mw_gts_attempts_group_idx on public.mw_gts_attempts (group_id);

-- 2. Night Bingo (papan 4x4)
create table if not exists public.mw_bingo_cells (
  id uuid primary key default gen_random_uuid(),
  row_idx integer not null check (row_idx between 0 and 3),
  col_idx integer not null check (col_idx between 0 and 3),
  category text not null check (category in ('Rides', 'Arcade', 'Landmark', 'Chill')),
  title text not null,
  description text,
  points integer not null check (points > 0),
  unique (row_idx, col_idx)
);

create table if not exists public.mw_bingo_submissions (
  id uuid primary key default gen_random_uuid(),
  cell_id uuid not null references public.mw_bingo_cells(id) on delete cascade,
  group_id uuid not null references public.mw_groups(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  file_key text,
  status text not null default 'ditinjau' check (status in ('sah', 'ditinjau', 'ulangi')),
  attempt integer not null default 1,
  review_note text,
  reviewed_by uuid references public.employees(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mw_bingo_submissions_cell_idx on public.mw_bingo_submissions (cell_id);
create index if not exists mw_bingo_submissions_group_idx on public.mw_bingo_submissions (group_id);
create index if not exists mw_bingo_submissions_emp_idx on public.mw_bingo_submissions (employee_id);
create index if not exists mw_bingo_submissions_reviewer_idx on public.mw_bingo_submissions (reviewed_by);

create table if not exists public.mw_bingo_settings (
  id integer primary key default 1 check (id = 1),
  ai_auto_pass_pct integer not null default 85,
  ai_review_pct integer not null default 50,
  max_retries integer not null default 5,
  quick_reject_reasons jsonb not null default '[]'::jsonb
);

-- 3. Karaoke Battle (desain final 9aj)
create table if not exists public.mw_karaoke_battles (
  id uuid primary key default gen_random_uuid(),
  sort integer not null default 0,
  group_a_id uuid references public.mw_groups(id) on delete set null,
  group_b_id uuid references public.mw_groups(id) on delete set null,
  scheduled_time text not null default '19.30',
  status text not null default 'menunggu' check (status in ('menunggu', 'berlangsung', 'selesai')),
  check (group_a_id is null or group_b_id is null or group_a_id <> group_b_id)
);

create index if not exists mw_karaoke_battles_a_idx on public.mw_karaoke_battles (group_a_id);
create index if not exists mw_karaoke_battles_b_idx on public.mw_karaoke_battles (group_b_id);

create table if not exists public.mw_karaoke_state (
  id integer primary key default 1 check (id = 1),
  screen_mode text not null default 'tim' check (screen_mode in ('tim', 'jadwal', 'vs', 'vote', 'selesai', 'jeda')),
  active_battle_id uuid references public.mw_karaoke_battles(id) on delete set null,
  voting_team text check (voting_team in ('a', 'b')),
  shuffled_at timestamptz,
  include_standings boolean not null default true,
  bod_weight_pct integer not null default 60,
  updated_at timestamptz not null default now()
);

create index if not exists mw_karaoke_state_battle_idx on public.mw_karaoke_state (active_battle_id);

create table if not exists public.mw_karaoke_votes (
  id uuid primary key default gen_random_uuid(),
  battle_id uuid not null references public.mw_karaoke_battles(id) on delete cascade,
  team_group_id uuid not null references public.mw_groups(id) on delete cascade,
  voter_id uuid not null references public.employees(id) on delete cascade,
  is_bod boolean not null default false,
  vocal integer not null check (vocal between 0 and 100),
  stage integer not null check (stage between 0 and 100),
  teamwork integer not null check (teamwork between 0 and 100),
  updated_at timestamptz not null default now(),
  unique (battle_id, team_group_id, voter_id)
);

create index if not exists mw_karaoke_votes_team_idx on public.mw_karaoke_votes (team_group_id);
create index if not exists mw_karaoke_votes_voter_idx on public.mw_karaoke_votes (voter_id);

-- 4. Wahana Jatim Park 1
create table if not exists public.mw_wahana_rides (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  tier text not null check (tier in ('Ekstrem', 'Adrenalin', 'Seru', 'Santai')),
  points integer not null check (points > 0),
  height_req text,
  photo_rule text,
  slots_per_group integer not null default 3,
  active boolean not null default true,
  is_reserve boolean not null default false,
  sort integer not null default 0
);

create table if not exists public.mw_wahana_slots (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.mw_wahana_rides(id) on delete cascade,
  group_id uuid not null references public.mw_groups(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  expires_at timestamptz not null,
  released_at timestamptz
);

create index if not exists mw_wahana_slots_ride_idx on public.mw_wahana_slots (ride_id, group_id);
create index if not exists mw_wahana_slots_emp_idx on public.mw_wahana_slots (employee_id);

create table if not exists public.mw_wahana_submissions (
  id uuid primary key default gen_random_uuid(),
  ride_id uuid not null references public.mw_wahana_rides(id) on delete cascade,
  group_id uuid not null references public.mw_groups(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  photographer_id uuid references public.employees(id) on delete set null,
  file_key text,
  status text not null default 'ditinjau' check (status in ('sah', 'ditinjau', 'ditolak')),
  review_note text,
  created_at timestamptz not null default now()
);

create index if not exists mw_wahana_submissions_ride_idx on public.mw_wahana_submissions (ride_id);
create index if not exists mw_wahana_submissions_group_idx on public.mw_wahana_submissions (group_id);
create index if not exists mw_wahana_submissions_emp_idx on public.mw_wahana_submissions (employee_id);
create index if not exists mw_wahana_submissions_photo_idx on public.mw_wahana_submissions (photographer_id);

-- 5. Vote umum
create table if not exists public.mw_vote_sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  duration_min integer not null default 10,
  status text not null default 'menunggu' check (status in ('menunggu', 'dibuka', 'selesai')),
  include_standings boolean not null default false,
  opens_at timestamptz,
  closes_at timestamptz
);

create table if not exists public.mw_vote_options (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.mw_vote_sessions(id) on delete cascade,
  label text not null,
  sort integer not null default 0
);

create index if not exists mw_vote_options_session_idx on public.mw_vote_options (session_id);

create table if not exists public.mw_vote_ballots (
  session_id uuid not null references public.mw_vote_sessions(id) on delete cascade,
  option_id uuid not null references public.mw_vote_options(id) on delete cascade,
  voter_id uuid not null references public.employees(id) on delete cascade,
  is_bod boolean not null default false,
  score integer not null check (score between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (session_id, option_id, voter_id)
);

create index if not exists mw_vote_ballots_option_idx on public.mw_vote_ballots (option_id);
create index if not exists mw_vote_ballots_voter_idx on public.mw_vote_ballots (voter_id);

-- 6. Award Night, Klasemen, Undangan, dan WLM
create table if not exists public.mw_award_night_state (
  id integer primary key default 1 check (id = 1),
  scores_locked_at timestamptz,
  reveal_stage integer not null default 0 check (reveal_stage between 0 and 5),
  wrapped_open boolean not null default false,
  intern_can_see_scores boolean not null default false
);

create table if not exists public.mw_award_invitations (
  employee_id uuid primary key references public.employees(id) on delete cascade,
  rsvp_status text not null default 'belum' check (rsvp_status in ('belum', 'hadir', 'menyesuaikan')),
  note text,
  responded_at timestamptz
);

create table if not exists public.mw_wlm_exports (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  employee_id uuid not null references public.employees(id) on delete cascade,
  personal_points integer not null,
  group_bonus_share integer not null,
  total_points integer not null,
  sent_at timestamptz not null default now(),
  reverted_at timestamptz,
  sent_by uuid references public.employees(id) on delete set null
);

create index if not exists mw_wlm_exports_batch_idx on public.mw_wlm_exports (batch_id);
create index if not exists mw_wlm_exports_emp_idx on public.mw_wlm_exports (employee_id);
create index if not exists mw_wlm_exports_by_idx on public.mw_wlm_exports (sent_by);

-- Keamanan: RLS aktif, hanya service_role
do $$
declare
  t text;
begin
  foreach t in array array[
    'mw_gts_sessions','mw_gts_spots','mw_gts_slots','mw_gts_attempts',
    'mw_bingo_cells','mw_bingo_submissions','mw_bingo_settings',
    'mw_karaoke_battles','mw_karaoke_state','mw_karaoke_votes',
    'mw_wahana_rides','mw_wahana_slots','mw_wahana_submissions',
    'mw_vote_sessions','mw_vote_options','mw_vote_ballots',
    'mw_award_night_state','mw_award_invitations','mw_wlm_exports'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
