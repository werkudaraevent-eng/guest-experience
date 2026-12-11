-- Wishing Wall video (11 Dec 2026): one video file per wish album, uploaded in Admin Unggah foto. The wall plays it alone
-- (wall_show = 'video') or after the cards and the word cloud (auto). The file sits in storage under the album's folder.
begin;
alter table public.up_albums add column if not exists wall_video_key text;
alter table public.up_albums add column if not exists wall_video_mime text check (wall_video_mime is null or wall_video_mime in ('video/mp4', 'video/webm'));
alter table public.up_albums add column if not exists wall_show text not null default 'auto';
alter table public.up_albums drop constraint if exists up_albums_wall_show_check;
alter table public.up_albums add constraint up_albums_wall_show_check check (wall_show in ('auto', 'cards', 'words', 'video'));
commit;
notify pgrst, 'reload schema';
