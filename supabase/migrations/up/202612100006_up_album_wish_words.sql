-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Unggah foto, a word limit for wishes (10 Dec 2026, the owner's ask: "ada yang request 3 kata"): a wish album may cap a wish at
-- 1 to 30 words, set in Admin Unggah foto → Pengaturan. Null: no word limit (only the 140 characters). Before this runs every
-- album takes 140 characters as now, and saving a limit answers "menunggu migrasi".
--
-- ROLLBACK (by hand): alter table public.up_albums drop column if exists wish_words;
begin;

alter table public.up_albums add column if not exists wish_words smallint;
alter table public.up_albums drop constraint if exists up_albums_wish_words_range;
alter table public.up_albums add constraint up_albums_wish_words_range check (wish_words is null or wish_words between 1 and 30);

commit;
notify pgrst, 'reload schema';
