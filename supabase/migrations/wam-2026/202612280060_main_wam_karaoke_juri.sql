-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- WAM 2026, Karaoke Battle: the BOD jury counts 60% and the participants 40% (owner's decision, 28 Dec 2026, replacing
-- the equal votes of 202612270030), and the jury judges four criteria instead of three.
--   mw_karaoke_votes.creativity       the fourth score, 0 to 100 like the others; empty in a vote from before.
--   mw_karaoke_state                  60% and the owner's criteria: 40, 25, 20 and 15 percent.
-- The settings are written on the first run only (while the column is not there yet); what Admin sets later stays.
-- Order against the deploy: run it before the release. The version running until then keeps working: it reads the
-- three criteria it knows. Without this the new version refuses a vote ("menunggu pembaruan sistem").
-- ROLLBACK (by hand): update public.mw_karaoke_state set bod_weight_pct = null, criteria = null where id = 1;
--   alter table public.mw_karaoke_votes drop column creativity;
begin;

do $$
begin
  if not exists (select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'mw_karaoke_votes' and column_name = 'creativity') then
    alter table public.mw_karaoke_votes add column creativity integer check (creativity between 0 and 100);
    update public.mw_karaoke_state set bod_weight_pct = 60, criteria = '{"even": false, "list": [
      {"id": "vocal", "label": "Teknik Vokal", "weight": 40},
      {"id": "stage", "label": "Penampilan Panggung", "weight": 25},
      {"id": "creativity", "label": "Kreativitas & Konsep", "weight": 20},
      {"id": "teamwork", "label": "Kekompakan Tim", "weight": 15}
    ]}'::jsonb, updated_at = now() where id = 1;
  end if;
end $$;

commit;

notify pgrst, 'reload schema';
