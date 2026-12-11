-- Wishing Wall slides (11 Dec 2026): what the wall plays, set in Admin Unggah foto. auto: the wish cards, then the cloud of the
-- words written most; cards: the cards only; words: the cloud only. The wall reads it every few seconds, so a change shows at once.
begin;
alter table public.up_albums add column if not exists wall_show text not null default 'auto';
alter table public.up_albums drop constraint if exists up_albums_wall_show_check;
alter table public.up_albums add constraint up_albums_wall_show_check check (wall_show in ('auto', 'cards', 'words'));
commit;
notify pgrst, 'reload schema';
