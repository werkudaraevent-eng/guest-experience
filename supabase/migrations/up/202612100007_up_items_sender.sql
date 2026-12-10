-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Unggah foto, one wish per phone (10 Dec 2026, the owner's ask: "maksimal satu saja wish nya"): a wish keeps a private mark of the
-- phone it came from (a keyed hash of a random cookie, never the device itself), so the same phone cannot send a second wish to an
-- album and can change its own one instead. Before this runs a phone may send more than one wish, as now.
--
-- ROLLBACK (by hand): drop index if exists public.up_items_sender; alter table public.up_items drop column if exists sender;
begin;

alter table public.up_items add column if not exists sender text check (sender is null or char_length(sender) = 32);
create index if not exists up_items_sender on public.up_items (album_id, sender) where sender is not null;

commit;
notify pgrst, 'reload schema';
