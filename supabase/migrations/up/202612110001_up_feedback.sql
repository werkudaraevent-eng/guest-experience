-- Wishing Corner feedback (11 Dec 2026): optional questions under the wish, from the panitia's list: three on a 1-5 scale
-- (senang, dihargai, manfaat) answered with a face, two in a few words (berkesan, berikutnya). An album asks them when
-- feedback is on. The answers stay with the wish and are seen only in the admin, never on the wall.
begin;
alter table public.up_albums add column if not exists feedback boolean not null default false;
alter table public.up_items add column if not exists feedback jsonb;
alter table public.up_items drop constraint if exists up_items_feedback_shape;
alter table public.up_items add constraint up_items_feedback_shape check (feedback is null or (jsonb_typeof(feedback) = 'object' and pg_column_size(feedback) <= 2000));
commit;
notify pgrst, 'reload schema';

-- CTL tonight:
update public.up_albums set feedback = true where slug = 'ctl';
