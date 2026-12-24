-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, Tanya AI in the phone app (owner, 24 Dec 2026):
--   mw_ai_prompts         a new task: tanya_wam (Admin WAM 2026 → AI tunes its answering style and switches it off).
--                         Only the check constraint changes: the row is written by Admin WAM's Simpan prompt.
-- Order against the deploy: either order works. Before this migration the app uses the built-in prompt
-- (DEFAULT_AI_PROMPTS.tanya_wam, switched on) and Admin WAM's Simpan answers that it waits for the migration.
-- Server only (service role): mw_ai_prompts stays closed to anon and authenticated.
-- ROLLBACK (by hand): delete from public.mw_ai_prompts where task_key = 'tanya_wam';
--   restore mw_ai_prompts_task_key_check to ('misi_foto', 'night_bingo', 'wahana_jtp1', 'momen_gratitude').
begin;

alter table public.mw_ai_prompts drop constraint if exists mw_ai_prompts_task_key_check;
alter table public.mw_ai_prompts add constraint mw_ai_prompts_task_key_check
  check (task_key in ('misi_foto', 'night_bingo', 'wahana_jtp1', 'momen_gratitude', 'tanya_wam'));

commit;
