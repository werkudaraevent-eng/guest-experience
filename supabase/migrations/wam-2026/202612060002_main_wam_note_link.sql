-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, notes: mw_notes.link accepts the app's address (docs/main-wam/KONTRAK.md §9 #45, audit jadwal berubah, butir 1).
--
-- Migration 202611200001 made mw_notes.link accept only addresses that start with /wam/acara. Since 21 Nov 2026
-- the app lives at /wam2026 (next.config.ts sends /wam/acara there for good), so a database that still has the old
-- check refuses any note that carries a link, and that note reaches no bell and no phone. The code now writes the
-- link in the old form (src/lib/main-wam/note-link.ts) so it works with or without this migration; this one lets
-- the database accept both forms, so the code can later write /wam2026 as it is.
--
-- Safe to run twice: it drops whatever check on mw_notes names the link column (found by its definition, not only
-- by the usual name mw_notes_link_check), then adds the relaxed one under that usual name. Needs 202611200001.
-- ROLLBACK (by hand, only while no row holds a /wam2026 link): the same two steps with '^/wam/acara($|[/?#])'.
begin;

do $$
declare
  existing record;
begin
  for existing in
    select conname from pg_constraint
    where conrelid = 'public.mw_notes'::regclass and contype = 'c' and pg_get_constraintdef(oid) ~ '\mlink\M'
  loop
    execute format('alter table public.mw_notes drop constraint %I', existing.conname);
  end loop;
end $$;

alter table public.mw_notes add constraint mw_notes_link_check
  check (link = '' or link ~ '^/wam(/acara|2026)($|[/?#])');

commit;
