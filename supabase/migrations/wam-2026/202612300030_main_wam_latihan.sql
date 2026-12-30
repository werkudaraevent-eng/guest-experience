-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, "Latihan" (owner, 30 Dec 2026): while the app is open to everyone, the penguji and Panitia WAM can play a game
-- that is still closed to participants. What they do is wiped when the practice ends. Running this file deletes nothing; it adds:
--   mw_latihan              one row per practice: which game, until when, the game as it was before, and a full copy of
--                           every row that was wiped. ended_at null = running; at most one running per game.
--   mw_latihan_targets()    the one list of what a game's practice leaves behind. What is not on it is never touched.
--   mw_latihan_mulai()      starts one. Refused (MW_LATIHAN_ISI) when the game already holds an answer, a photo or a vote, so
--                           everything found there at the end was made in the practice, never by a participant.
--   mw_latihan_selesai()    copies, wipes and sets the game back, all or nothing. Rows made at or after the moment the practice
--                           stopped are never touched, however late this runs. A second call changes nothing.
--   mw_mosaic_sources       the same view as in 202612290070, without the photos of a game in practice.
-- Photo files stay in storage. Needs every wam-2026 migration up to 202612290070.
-- Order against the deploy: before or after. Without it the button in Kunci game says it waits.
-- Safe to run again.
-- ROLLBACK (by hand; end every practice first; the copies are lost): run the view of 202612290070 again; drop function
--   public.mw_latihan_selesai(text, uuid, timestamptz), public.mw_latihan_mulai(text, uuid, timestamptz), public.mw_latihan_targets(text);
--   drop table public.mw_latihan;
begin;

create table if not exists public.mw_latihan (
  id uuid primary key default gen_random_uuid(),
  game text not null check (game in ('guess-the-spot', 'karaoke', 'night-bingo', 'wahana', 'vote', 'kuis')),
  started_at timestamptz not null default now(),
  started_by uuid references public.employees(id) on delete set null,
  ends_at timestamptz not null,
  -- {table: [rows]}: what is set back rather than removed, as it was before.
  before jsonb not null default '{}',
  ended_at timestamptz,
  ended_by uuid references public.employees(id) on delete set null,
  counts jsonb,
  -- {table: [rows]}: what was wiped.
  saved jsonb,
  check (ends_at > started_at)
);
create unique index if not exists mw_latihan_running on public.mw_latihan (game) where ended_at is null;
create index if not exists mw_latihan_started_by_idx on public.mw_latihan (started_by);
create index if not exists mw_latihan_ended_by_idx on public.mw_latihan (ended_by);
alter table public.mw_latihan enable row level security;
revoke all on public.mw_latihan from public, anon, authenticated;
grant select, insert, update, delete on public.mw_latihan to service_role;

-- Children before their parents. `made`: when the row was made or last written. `result`: a row that proves the game was played.
create or replace function public.mw_latihan_targets(p_game text)
returns table (ord integer, tbl text, cond text, made text, result boolean)
language sql immutable set search_path = public, pg_temp as $$
  select t.ord, t.tbl, t.cond, t.made, t.result from (values
    ('guess-the-spot', 10, 'mw_gts_attempts', 'true', 'created_at', true),
    ('guess-the-spot', 11, 'mw_game_openings', 'x.game = ''guess-the-spot''', 'opened_at', false),
    ('guess-the-spot', 12, 'pw_settings', 'x.key in (''mwr_guess_the_spot'', ''mwr_guess_the_spot_tv'')', 'updated_at', false),
    ('karaoke', 20, 'mw_karaoke_votes', 'true', 'updated_at', true),
    ('karaoke', 21, 'mw_game_openings', 'x.game = ''karaoke''', 'opened_at', false),
    ('karaoke', 22, 'pw_settings', 'left(x.key, 4) = ''mwk_'' or x.key in (''mwr_karaoke'', ''mwr_karaoke_tv'')', 'updated_at', false),
    ('night-bingo', 30, 'mw_bingo_submissions', 'true', 'created_at', true),
    ('night-bingo', 31, 'mw_free_photos', 'x.venue = ''bns''', 'created_at', true),
    ('night-bingo', 32, 'pw_settings', 'x.key in (''mwr_night_bingo'', ''mwr_night_bingo_tv'')', 'updated_at', false),
    ('wahana', 40, 'mw_wahana_submissions', 'true', 'created_at', true),
    ('wahana', 41, 'mw_wahana_slots', 'true', 'claimed_at', true),
    ('wahana', 42, 'mw_free_photos', 'x.venue = ''jtp1''', 'created_at', true),
    ('wahana', 43, 'pw_settings', 'x.key in (''mwr_wahana'', ''mwr_wahana_tv'')', 'updated_at', false),
    ('vote', 50, 'mw_vote_ballots', 'true', 'updated_at', true),
    ('vote', 51, 'mw_game_openings', 'x.game = ''vote''', 'opened_at', false),
    ('kuis', 60, 'mw_quiz_answers', 'true', 'received_at', true),
    ('kuis', 61, 'mw_quiz_players', 'true', 'joined_at', true)
  ) as t(game, ord, tbl, cond, made, result) where t.game = p_game
$$;

create or replace function public.mw_latihan_mulai(p_game text, p_by uuid, p_until timestamptz)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  t record;
  n bigint;
  rows jsonb;
  was jsonb := '{}';
  made public.mw_latihan;
begin
  -- First the row: a second panitia pressing at the same moment meets mw_latihan_running (23505).
  insert into public.mw_latihan (game, started_by, ends_at) values (p_game, p_by, p_until) returning * into made;
  for t in select * from public.mw_latihan_targets(p_game) x where x.result order by x.ord loop
    execute format('select count(*) from public.%I x where %s', t.tbl, t.cond) into n;
    if n > 0 then raise exception 'MW_LATIHAN_ISI' using errcode = 'P0001', detail = t.tbl; end if;
  end loop;
  for t in select unnest(case p_game
      when 'guess-the-spot' then array['mw_gts_sessions'] when 'karaoke' then array['mw_karaoke_battles', 'mw_karaoke_state']
      when 'vote' then array['mw_vote_sessions'] when 'kuis' then array['mw_quiz_runs'] else '{}'::text[] end) as tbl loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from public.%I x', t.tbl) into rows;
    was := was || jsonb_build_object(t.tbl, rows);
  end loop;
  if p_game = 'vote' then
    was := was || jsonb_build_object('voteHasil', (select module_config #> '{layar,voteHasil}' from public.mw_settings limit 1));
  end if;
  update public.mw_latihan set before = was where id = made.id;
  return jsonb_build_object('id', made.id, 'started_at', made.started_at, 'ends_at', made.ends_at);
end $$;

-- p_cut: when participants could first get in, if that was before now; what was made from then on is theirs and stays.
create or replace function public.mw_latihan_selesai(p_game text, p_by uuid default null, p_cut timestamptz default null)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  now_practice public.mw_latihan;
  cut timestamptz;
  t record;
  n bigint;
  v_gone jsonb;
  v_counts jsonb := '{}';
  v_saved jsonb := '{}';
begin
  select * into now_practice from public.mw_latihan where game = p_game and ended_at is null for update;
  if not found then return jsonb_build_object('ended', false); end if;
  cut := least(clock_timestamp(), now_practice.ends_at, coalesce(p_cut, 'infinity'::timestamptz));

  for t in select * from public.mw_latihan_targets(p_game) order by ord loop
    execute format('with gone as (delete from public.%I x where (%s) and x.%I < $1 returning x.*) select count(*), coalesce(jsonb_agg(to_jsonb(gone)), ''[]'') from gone', t.tbl, t.cond, t.made)
      into n, v_gone using cut;
    v_saved := jsonb_set(v_saved, array[t.tbl], coalesce(v_saved->t.tbl, '[]') || v_gone);
    v_counts := jsonb_set(v_counts, array[t.tbl], to_jsonb(coalesce((v_counts->>t.tbl)::bigint, 0) + n));
  end loop;

  -- The game as it was. What was opened from the cut on is the real game: it stays.
  if p_game = 'guess-the-spot' then
    update public.mw_gts_sessions s set status = b.status, opens_at = b.opens_at, closes_at = b.closes_at, auto_open_at = b.auto_open_at
      from jsonb_populate_recordset(null::public.mw_gts_sessions, now_practice.before->'mw_gts_sessions') b
      where s.id = b.id and (s.status, s.opens_at, s.closes_at) is distinct from (b.status, b.opens_at, b.closes_at) and (s.opens_at is null or s.opens_at < cut);
  elsif p_game = 'vote' then
    update public.mw_vote_sessions s set status = b.status, opens_at = b.opens_at, closes_at = b.closes_at, active_option_id = (select o.id from public.mw_vote_options o where o.id = b.active_option_id)
      from jsonb_populate_recordset(null::public.mw_vote_sessions, now_practice.before->'mw_vote_sessions') b
      where s.id = b.id and (s.status, s.opens_at, s.closes_at, s.active_option_id) is distinct from (b.status, b.opens_at, b.closes_at, b.active_option_id) and (s.opens_at is null or s.opens_at < cut);
    -- One made during the practice goes back to waiting.
    update public.mw_vote_sessions s set status = 'menunggu', opens_at = null, closes_at = null, active_option_id = null
      where s.status <> 'menunggu' and s.opens_at < cut and not exists (select 1 from jsonb_array_elements(now_practice.before->'mw_vote_sessions') b where (b->>'id')::uuid = s.id);
    update public.mw_settings set module_config = jsonb_set(module_config, '{layar,voteHasil}', coalesce(now_practice.before->'voteHasil', 'null'))
      where module_config #> '{layar,voteHasil}' is distinct from now_practice.before->'voteHasil' and module_config ? 'layar';
  elsif p_game = 'karaoke' then
    -- The line-up, its order and the wheel. Not when the panitia already runs the real evening.
    if not exists (select 1 from public.mw_karaoke_state where updated_at >= cut) and not exists (select 1 from public.mw_karaoke_votes) then
      update public.mw_karaoke_state set active_battle_id = null, voting_team = null;
      delete from public.mw_karaoke_battles x where not exists (select 1 from jsonb_array_elements(now_practice.before->'mw_karaoke_battles') b where (b->>'id')::uuid = x.id);
      insert into public.mw_karaoke_battles select b.* from jsonb_populate_recordset(null::public.mw_karaoke_battles, now_practice.before->'mw_karaoke_battles') b
        on conflict (id) do update set sort = excluded.sort, group_a_id = excluded.group_a_id, group_b_id = excluded.group_b_id, scheduled_time = excluded.scheduled_time, status = excluded.status;
      update public.mw_karaoke_state s set screen_mode = b.screen_mode, active_battle_id = b.active_battle_id, voting_team = b.voting_team, shuffled_at = b.shuffled_at
        from jsonb_populate_recordset(null::public.mw_karaoke_state, now_practice.before->'mw_karaoke_state') b where s.id = b.id;
    end if;
  elsif p_game = 'kuis' then
    with gone as (
      delete from public.mw_quiz_runs x where x.created_at < cut
        and not exists (select 1 from jsonb_array_elements(now_practice.before->'mw_quiz_runs') b where (b->>'id')::uuid = x.id)
        and not exists (select 1 from public.mw_quiz_players p where p.run_id = x.id)
      returning x.*)
      select count(*), coalesce(jsonb_agg(to_jsonb(gone)), '[]') into n, v_gone from gone;
    v_saved := v_saved || jsonb_build_object('mw_quiz_runs', v_gone);
    v_counts := v_counts || jsonb_build_object('mw_quiz_runs', n);
    -- rev goes up, so an open phone or control notices.
    update public.mw_quiz_runs s set phase = b.phase, question_index = b.question_index, phase_at = b.phase_at, pauses = b.pauses, canceled = b.canceled,
        boards = b.boards, podium_revealed = b.podium_revealed, ended_at = b.ended_at, rev = s.rev + 1, updated_at = now()
      from jsonb_populate_recordset(null::public.mw_quiz_runs, now_practice.before->'mw_quiz_runs') b
      where s.id = b.id and s.rev <> b.rev and s.phase_at < cut and not exists (select 1 from public.mw_quiz_players p where p.run_id = s.id);
  end if;

  update public.mw_latihan l set ended_at = now(), ended_by = p_by, counts = v_counts, saved = v_saved where l.id = now_practice.id;
  return jsonb_build_object('ended', true, 'counts', v_counts);
end $$;

create or replace view public.mw_mosaic_sources with (security_invoker = true) as
  select 'momen'::text as source, p.id as source_id, p.owner_id, p.tile_key as file_key, p.visible_at as shown_at
    from public.mw_photos p where p.status = 'tampil' and p.audience = 'semua' and p.tile_key is not null
  union all
  select 'bingo', b.id, b.employee_id, b.file_key, coalesce(b.reviewed_at, b.created_at)
    from public.mw_bingo_submissions b where b.status = 'sah' and b.file_key is not null
      and not exists (select 1 from public.mw_latihan l where l.game = 'night-bingo' and l.ended_at is null)
  union all
  select 'wahana', w.id, w.employee_id, w.file_key, w.created_at
    from public.mw_wahana_submissions w where w.status = 'sah' and w.file_key is not null
      and not exists (select 1 from public.mw_latihan l where l.game = 'wahana' and l.ended_at is null)
  union all
  select 'bebas', f.id, f.employee_id, f.file_key, coalesce(f.reviewed_at, f.created_at)
    from public.mw_free_photos f where f.status = 'sah'
      and not exists (select 1 from public.mw_latihan l where l.game = case f.venue when 'bns' then 'night-bingo' else 'wahana' end and l.ended_at is null)
  union all
  select 'fotografer', g.id, null::uuid, g.thumb_key, g.created_at
    from public.mw_photographer_photos g join public.mw_photographer_albums a on a.id = g.album_id
    where g.hidden_at is null and g.deleted_at is null and a.hidden_at is null and a.deleted_at is null;
revoke all on public.mw_mosaic_sources from public, anon, authenticated;
grant select on public.mw_mosaic_sources to service_role;

revoke all on function public.mw_latihan_targets(text), public.mw_latihan_mulai(text, uuid, timestamptz), public.mw_latihan_selesai(text, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.mw_latihan_targets(text), public.mw_latihan_mulai(text, uuid, timestamptz), public.mw_latihan_selesai(text, uuid, timestamptz) to service_role;

commit;

notify pgrst, 'reload schema';
