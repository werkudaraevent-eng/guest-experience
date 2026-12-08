-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization. After 202612080002.
-- Event gallery switches (8 Dec 2026): guests see an event's gallery only once staff share it after the event (default off),
-- and an admin can switch an event's photos off the TV (default on, every event).
begin;

alter table public.gallery_settings alter column guests_see_gallery set default false;
alter table public.gallery_settings add column tv_enabled boolean not null default true;

commit;
