-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, points for activities and the team roles (owner's decisions, 23 Dec 2026):
--   mw_point_rules        one row, set in Admin WAM 2026: points per Momen post (default 20) with a pause between
--                         posts that earn points (default 60 minutes, no daily cap), the AI gratitude bonus of a
--                         post's status (default 10 to 50), and Jejak karbon (default 30, once, when anything is filled).
--   mw_point_entries      three new kinds: momen, gratitude, karbon. `ref` names what earned them (the photo, or the
--                         person for karbon); one row per kind and ref, so a repeat never pays twice.
--                         These points are the person's own and also count for their team (as Misi mandiri).
--   mw_ai_prompts         a new task: momen_gratitude (the prompt is edited in Admin WAM 2026, Verifikasi AI).
--   mw_groups             the team's identity from "WAM 2026 Announce Kelompok": tagline, specialization, motto.
--   mw_group_members      each member's role in the team (Pencetus ide, Eksekutor, ...).
-- Order against the deploy: either order works; the app reads every new column and table with a fallback.
-- Server only (service role): closed to anon and authenticated.
-- ROLLBACK (by hand): delete from public.mw_point_entries where kind in ('momen', 'gratitude', 'karbon');
--   drop index public.mw_point_entries_ref; alter table public.mw_point_entries drop column ref;
--   restore mw_point_entries_kind_check to ('misi', 'manual'); drop table public.mw_point_rules;
--   delete from public.mw_ai_prompts where task_key = 'momen_gratitude'; restore mw_ai_prompts_task_key_check;
--   alter table public.mw_groups drop column tagline, drop column specialization, drop column motto;
--   alter table public.mw_group_members drop column team_role.
begin;

create table if not exists public.mw_point_rules (
  id boolean primary key default true check (id),
  momen_points integer not null default 20 check (momen_points between 0 and 1000),
  momen_cooldown_min integer not null default 60 check (momen_cooldown_min between 0 and 1440),
  gratitude_min integer not null default 10 check (gratitude_min between 0 and 1000),
  gratitude_max integer not null default 50 check (gratitude_max between 0 and 1000),
  karbon_points integer not null default 30 check (karbon_points between 0 and 1000),
  updated_at timestamptz not null default now(),
  constraint mw_point_rules_gratitude check (gratitude_min <= gratitude_max)
);
insert into public.mw_point_rules (id) values (true) on conflict do nothing;
alter table public.mw_point_rules enable row level security;
revoke all on public.mw_point_rules from public, anon, authenticated;

alter table public.mw_point_entries add column if not exists ref text check (ref is null or char_length(ref) <= 80);
alter table public.mw_point_entries drop constraint if exists mw_point_entries_kind_check;
alter table public.mw_point_entries add constraint mw_point_entries_kind_check check (kind in ('misi', 'manual', 'momen', 'gratitude', 'karbon'));
create unique index if not exists mw_point_entries_ref on public.mw_point_entries (kind, ref) where ref is not null;
create index if not exists mw_point_entries_person_kind on public.mw_point_entries (employee_id, kind, created_at desc);

alter table public.mw_ai_prompts drop constraint if exists mw_ai_prompts_task_key_check;
alter table public.mw_ai_prompts add constraint mw_ai_prompts_task_key_check check (task_key in ('misi_foto', 'night_bingo', 'wahana_jtp1', 'momen_gratitude'));

alter table public.mw_groups add column if not exists tagline text not null default '' check (char_length(tagline) <= 80);
alter table public.mw_groups add column if not exists specialization text not null default '' check (char_length(specialization) <= 80);
alter table public.mw_groups add column if not exists motto text not null default '' check (char_length(motto) <= 120);
alter table public.mw_group_members add column if not exists team_role text not null default '' check (char_length(team_role) <= 40);

commit;
