-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, Karaoke Battle: every vote counts the same (owner's decision, 27 Dec 2026).
--   mw_karaoke_state.bod_weight_pct   may be empty; empty = a BOD's vote counts as much as a participant's.
--                                     A number still is the BOD jury's share in percent (Admin WAM 2026, Game).
-- The saved 60% becomes empty on the first run only; a share Admin sets later stays when this runs again.
-- Order against the deploy: run it after the release. Before that the Klasemen keeps counting 60%, but the BOD's
-- screen would say 0%. Until this runs the saved 60% counts, and Admin refuses equal votes ("menunggu pembaruan sistem").
-- ROLLBACK (by hand): update public.mw_karaoke_state set bod_weight_pct = 60 where bod_weight_pct is null;
--   alter table public.mw_karaoke_state alter column bod_weight_pct set default 60, alter column bod_weight_pct set not null.
begin;

do $$
begin
  if exists (select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'mw_karaoke_state' and column_name = 'bod_weight_pct' and is_nullable = 'NO') then
    alter table public.mw_karaoke_state alter column bod_weight_pct drop not null, alter column bod_weight_pct drop default;
    update public.mw_karaoke_state set bod_weight_pct = null, updated_at = now() where id = 1;
  end if;
end $$;

commit;
