-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, Kiriman spesial: the Kartu selamat datang di kamar (owner's request, 28 Dec 2026), a third kiriman beside
-- the Undangan Award Night and Wrapped (202612230004), controlled from Admin WAM 2026.
--   kind 'kamar'   its row, unsent and for the penguji only until the owner changes it.
--   card           the card's own text ({hello, snack, wish}); an empty part shows the approved wording
--                  (WELCOME_TEXT in src/lib/main-wam/kiriman.ts).
--   interns        whether interns (Navigator WAM) receive it too; only read for 'kamar'.
-- "{nama}" in the notification is each person's nama panggilan on their own phone.
-- Order against the deploy: either order works; before this runs the two older kiriman work as they did and Admin says
-- the card waits for the system update. Safe to run twice. Nothing is sent by running it.
-- ROLLBACK (by hand): delete from public.mw_special_sends where kind = 'kamar' (its recipients go with it);
--   alter table public.mw_special_sends drop constraint mw_special_sends_kind_check;
--   alter table public.mw_special_sends add constraint mw_special_sends_kind_check check (kind in ('undangan', 'wrapped'));
--   alter table public.mw_special_sends drop column card, drop column interns;
begin;

alter table public.mw_special_sends drop constraint if exists mw_special_sends_kind_check;
alter table public.mw_special_sends add constraint mw_special_sends_kind_check check (kind in ('kamar', 'undangan', 'wrapped'));

alter table public.mw_special_sends add column if not exists card jsonb not null default '{}'::jsonb;
alter table public.mw_special_sends add column if not exists interns boolean not null default false;
alter table public.mw_special_sends drop constraint if exists mw_special_sends_card_check;
alter table public.mw_special_sends add constraint mw_special_sends_card_check check (jsonb_typeof(card) = 'object');

insert into public.mw_special_sends (kind, title, body, audience)
values ('kamar', '{nama}, selamat datang di kamarmu', 'Ada kartu kecil dan cemilan untukmu. Ketuk untuk membuka.', 'penguji')
on conflict (kind) do nothing;

commit;

-- The API reads the new columns at once.
notify pgrst, 'reload schema';
