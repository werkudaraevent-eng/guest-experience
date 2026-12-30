-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, "Reset hasil uji" (owner, 29 Dec 2026): one button in Admin WAM 2026 that clears what the penguji did while
-- testing, so the next test starts clean. Running this file deletes nothing; it only adds:
--   mw_uji_resets       one row per reset: when, by whom, and a full copy of every row that was removed or set back.
--   mw_uji_targets()    the one list of what counts as a test result. What is not on it is never touched.
--   mw_uji_reset()      p_run false: only counts. p_run true: copies, removes and sets the games back, all or nothing.
-- Refused by the database itself (nothing changes): outside mode uji (MW_UJI_ONLY), or when somebody who is neither a
-- listed penguji nor Panitia WAM has results (MW_UJI_OUTSIDERS), for then it is no longer only a test.
-- pw_settings, pw_announcements and pw_notification_receipts are shared with Pra WAM: only WAM 2026's own keys (mwo_,
-- mwk_, mwc_, mwp_) and the announcements that have a row in mw_notes.
-- Photo files stay in storage. Needs every wam-2026 migration up to 202612290040; a table that is missing is skipped.
-- Order against the deploy: before or after. Without it the card in Admin says it waits.
-- Safe to run again.
-- ROLLBACK (by hand; the copies are lost): drop function public.mw_uji_reset(boolean, uuid); drop function
--   public.mw_uji_targets(); drop table public.mw_uji_resets;
begin;

create table if not exists public.mw_uji_resets (
  id uuid primary key default gen_random_uuid(),
  reset_at timestamptz not null default now(),
  reset_by uuid references public.employees(id) on delete set null,
  counts jsonb not null,
  -- {table: [rows]}, the rows as they were before the reset.
  saved jsonb not null
);
create index if not exists mw_uji_resets_by_idx on public.mw_uji_resets (reset_by);
alter table public.mw_uji_resets enable row level security;
revoke all on public.mw_uji_resets from public, anon, authenticated;
grant select, insert, update, delete on public.mw_uji_resets to service_role;

-- Children before their parents, so every row is copied before a cascade could take it. `who`: the person who made it.
create or replace function public.mw_uji_targets()
returns table (ord integer, part text, tbl text, cond text, who text)
language sql immutable set search_path = public, pg_temp as $$
  values
    (10, 'gts', 'mw_gts_attempts', 'true', 'employee_id'),
    (20, 'bingo', 'mw_bingo_submissions', 'true', 'employee_id'),
    (30, 'wahana', 'mw_wahana_submissions', 'true', 'employee_id'),
    (31, 'wahana_slot', 'mw_wahana_slots', 'true', 'employee_id'),
    (40, 'foto_bebas', 'mw_free_photos', 'true', 'employee_id'),
    (50, 'karaoke', 'mw_karaoke_votes', 'true', 'voter_id'),
    (51, 'karaoke_setelan', 'pw_settings', 'left(key, 4) = ''mwk_''', null),
    (60, 'vote', 'mw_vote_ballots', 'true', 'voter_id'),
    (61, 'award', 'mw_award_approvals', 'true', null),
    (62, 'award', 'mw_award_votes', 'true', 'voter_id'),
    -- The sports, their points (mwo_atur) and the pools (mwo_pool_) are the setup, so they stay.
    (70, 'olahraga', 'pw_settings', 'key ~ ''^mwo_(hasil|laga)_''', null),
    (71, 'nilai_manual', 'mw_group_point_adjustments', 'true', null),
    (80, 'pasar', 'pw_settings', 'left(key, 4) = ''mwp_''', null),
    (90, 'kuis_jawaban', 'mw_quiz_answers', 'true', 'employee_id'),
    (91, 'kuis_pemain', 'mw_quiz_players', 'true', 'employee_id'),
    (92, 'kuis', 'mw_quiz_runs', 'true', null),
    (100, 'poin', 'mw_point_entries', 'true', 'employee_id'),
    (110, 'deteksi', 'mw_photo_detections', 'true', null),
    (111, 'misi', 'mw_mission_completions', 'true', 'employee_id'),
    (120, 'karbon', 'mw_carbon_entries', 'true', 'employee_id'),
    (121, 'karbon', 'pw_settings', 'left(key, 4) = ''mwc_''', null),
    (130, 'absen', 'mw_attendance', 'true', 'employee_id'),
    (140, 'laporan', 'mw_photo_comment_reports', 'true', 'reporter_id'),
    (141, 'komentar', 'mw_photo_comments', 'true', 'employee_id'),
    (142, 'reaksi', 'mw_photo_reactions', 'true', 'employee_id'),
    (143, 'reaksi', 'mw_photo_hearts', 'true', 'employee_id'),
    (144, 'dilihat', 'mw_photo_seen', 'true', 'employee_id'),
    (145, 'laporan', 'mw_photo_reports', 'true', 'reporter_id'),
    (146, 'tanda', 'mw_photo_tags', 'true', 'employee_id'),
    (147, 'sinyal', 'mw_photo_signals', 'true', 'owner_id'),
    (148, 'mozaik', 'mw_mosaic_tiles', 'true', null),
    (149, 'moderasi', 'mw_moderation_log', 'true', null),
    -- A photo an award nominee uses is content Admin chose: it stays.
    (150, 'foto', 'mw_photos', 'not exists (select 1 from public.mw_award_nominees n where n.photo_id = x.id)', 'owner_id'),
    (160, 'kiriman', 'mw_special_recipients', 'true', 'employee_id'),
    (170, 'pembuka', 'mw_game_openings', 'true', null),
    -- Only WAM 2026's own notes, never one that carries a choice (Olahraga pagi): its answers would go with it.
    (180, 'lonceng', 'pw_notification_receipts', 'exists (select 1 from public.mw_notes n where n.announcement_id = x.announcement_id) and not exists (select 1 from public.mw_choices c where c.announcement_id = x.announcement_id)', null),
    (181, 'notifikasi', 'pw_announcements', 'exists (select 1 from public.mw_notes n where n.announcement_id = x.id) and not exists (select 1 from public.mw_choices c where c.announcement_id = x.id)', null)
$$;

create or replace function public.mw_uji_reset(p_run boolean, p_by uuid default null)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  now_mode text;
  t record;
  n bigint;
  gone jsonb;
  people uuid[];
  everyone uuid[] := '{}';
  outsiders integer;
  counts jsonb := '{}';
  saved jsonb := '{}';
  games integer;
  made uuid;
begin
  -- The mode cannot change under a reset: opening the app to everyone waits for it, or it sees the new mode.
  if p_run then select mode into now_mode from public.mw_settings limit 1 for update;
  else select mode into now_mode from public.mw_settings limit 1; end if;
  if p_run and now_mode is distinct from 'uji' then raise exception 'MW_UJI_ONLY' using errcode = 'P0001'; end if;

  for t in select * from public.mw_uji_targets() order by ord loop
    continue when to_regclass('public.' || t.tbl) is null;
    execute format('select count(*) from public.%I x where %s', t.tbl, t.cond) into n;
    counts := jsonb_set(counts, array[t.part], to_jsonb(coalesce((counts->>t.part)::bigint, 0) + n));
    if t.who is not null then
      execute format('select array_agg(distinct x.%I) from public.%I x where %s', t.who, t.tbl, t.cond) into people;
      everyone := everyone || coalesce(people, '{}');
    end if;
  end loop;
  select count(distinct person) into outsiders from unnest(everyone) person
    where person not in (select employee_id from public.mw_testers)
      and person not in (select s.employee_id from public.pw_event_staff s join public.pw_events e on e.id = s.event_id where e.kind = 'wam');
  select (select count(*) from public.mw_gts_sessions where status <> 'belum') + (select count(*) from public.mw_vote_sessions where status <> 'menunggu') into games;
  counts := counts || jsonb_build_object('game_dibuka', games);

  if not p_run then
    return jsonb_build_object('mode', now_mode, 'outsiders', outsiders, 'counts', counts, 'last', (select max(reset_at) from public.mw_uji_resets));
  end if;
  if outsiders > 0 then raise exception 'MW_UJI_OUTSIDERS' using errcode = 'P0001', detail = outsiders::text; end if;

  -- What is set back rather than removed, as it was. mw_notes goes with its announcement, so it is copied here too.
  for t in select unnest(array['mw_gts_sessions', 'mw_vote_sessions', 'mw_karaoke_state', 'mw_karaoke_battles', 'mw_award_night_state', 'mw_special_sends', 'mw_notes']) as tbl loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x', t.tbl) into gone;
    saved := saved || jsonb_build_object(t.tbl, gone);
  end loop;

  for t in select * from public.mw_uji_targets() order by ord loop
    continue when to_regclass('public.' || t.tbl) is null;
    execute format('with gone as (delete from public.%I x where %s returning x.*) select coalesce(jsonb_agg(to_jsonb(gone)), ''[]'') from gone', t.tbl, t.cond) into gone;
    saved := jsonb_set(saved, array[t.tbl], coalesce(saved->t.tbl, '[]') || gone);
  end loop;

  -- A time that has passed would open the game again by itself, or send the kiriman at once.
  update public.mw_gts_sessions set status = 'belum', opens_at = null, closes_at = null, auto_open_at = case when auto_open_at > now() then auto_open_at end where status <> 'belum';
  update public.mw_vote_sessions set status = 'menunggu', opens_at = null, closes_at = null, active_option_id = null where status <> 'menunggu';
  update public.mw_award_night_state set scores_locked_at = null, scores_locked_by = null, scores_snapshot = null, reveal_stage = 0, wrapped_open = false, screen = 'kosong' where id = 1;
  update public.mw_special_sends set send_at = case when sent_at is null then send_at end, sent_at = null, sent_count = 0, test_sent_at = null where sent_at is not null or test_sent_at is not null;

  insert into public.mw_uji_resets (reset_by, counts, saved) values (p_by, counts, saved) returning id into made;
  return jsonb_build_object('mode', now_mode, 'outsiders', 0, 'counts', counts, 'last', now(), 'id', made);
end $$;

revoke all on function public.mw_uji_targets() from public, anon, authenticated;
revoke all on function public.mw_uji_reset(boolean, uuid) from public, anon, authenticated;
grant execute on function public.mw_uji_targets() to service_role;
grant execute on function public.mw_uji_reset(boolean, uuid) to service_role;

commit;

notify pgrst, 'reload schema';
