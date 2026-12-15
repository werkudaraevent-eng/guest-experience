-- LOCAL REVIEW ONLY. Run by the owner in the Supabase SQL Editor, after 202612150002.
--
-- 1. A TV with a list of its own (Admin TV → Layar TV, 15 Des 2026): pw_tv_screens.own_list. When true,
--    that TV plays only the rows that name it, not the rows for every TV. The TVs there are now keep
--    false (they follow the main list as before, until the admin changes it); a TV added from now on is
--    saved with true by the app.
-- 2. A countdown (hitung_mundur) may have a background picture: its row points at a picture
--    (slide_id), like a birthday greeting's photo.
--
-- ROLLBACK (by hand):
--   alter table public.pw_tv_screens drop column own_list;
--   update public.pw_tv_items set slide_id = null where kind = 'hitung_mundur';
--   alter table public.pw_tv_items drop constraint pw_tv_items_picture_check;
--   alter table public.pw_tv_items add constraint pw_tv_items_picture_check
--     check (case kind when 'gambar' then slide_id is not null when 'ultah' then true else slide_id is null end);
begin;

alter table public.pw_tv_screens add column if not exists own_list boolean not null default false;

alter table public.pw_tv_items drop constraint pw_tv_items_picture_check;
alter table public.pw_tv_items add constraint pw_tv_items_picture_check
  check (case kind when 'gambar' then slide_id is not null when 'ultah' then true when 'hitung_mundur' then true else slide_id is null end);

commit;
