-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, what a Momen post is worth (owner, 31 Dec 2026: spam and AI-made posts stay up but earn no points):
--   mw_post_checks   one row per judged post: the AI's verdict with its two scores and one-line reason, and the panitia's
--                    own word when they gave one in Pemantau. The points themselves stay in mw_point_entries (an entry with
--                    ref 'ditarik:<photo>' takes them back). Goes with its photo.
--   mw_ai_prompts    a new task: momen_kualitas (Admin WAM 2026, Verifikasi AI tunes or switches it off).
-- No existing row changes: points already given stay, and posts sent before this are not judged.
-- Order against the deploy: before or after. Without it no post is judged and points are given as before.
-- Safe to run again.
-- ROLLBACK (by hand; the verdicts are lost, points held stay held): delete from public.mw_ai_prompts where task_key =
--   'momen_kualitas'; restore mw_ai_prompts_task_key_check without it; drop table public.mw_post_checks.
--   To give every held point back first: delete from public.mw_point_entries where ref like 'ditarik:%' and note in
--   ('Terdeteksi sebagai spam', 'Terdeteksi buatan AI').
begin;

create table if not exists public.mw_post_checks (
  id uuid primary key references public.mw_photos (id) on delete cascade,
  -- The AI's answer; all null when only the panitia judged it.
  verdict text check (verdict in ('berkualitas', 'ragu', 'spam', 'ai')),
  spam_score smallint check (spam_score between 0 and 100),
  ai_score smallint check (ai_score between 0 and 100),
  reason text check (char_length(reason) <= 300),
  model text check (char_length(model) <= 200),
  checked_at timestamptz,
  -- The panitia's word, over the AI's; decided_by null: the super admin.
  decision text check (decision in ('wajar', 'spam', 'ai')),
  decided_by uuid references public.employees (id) on delete set null,
  decided_at timestamptz
);
create index if not exists mw_post_checks_decided_by_idx on public.mw_post_checks (decided_by) where decided_by is not null;
alter table public.mw_post_checks enable row level security;
revoke all on public.mw_post_checks from public, anon, authenticated;
grant select, insert, update, delete on public.mw_post_checks to service_role;

alter table public.mw_ai_prompts drop constraint if exists mw_ai_prompts_task_key_check;
alter table public.mw_ai_prompts add constraint mw_ai_prompts_task_key_check
  check (task_key in ('misi_foto', 'night_bingo', 'wahana_jtp1', 'momen_gratitude', 'momen_kualitas', 'tanya_wam'));

commit;
