-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization. After 202612080002.
-- Event photos on the TV (8 Dec 2026): an upload link can send its photos straight to the TV ("Foto acara" template,
-- tv/202612080003), and a photo can be put on or taken off the TV from the gallery. A photo from a TV link is shown at once.
begin;

alter table public.gallery_upload_links add column to_tv boolean not null default false;
alter table public.gallery_photos add column on_tv boolean not null default false;
alter table public.gallery_photos add column tv_at timestamptz;
create index gallery_photos_tv on public.gallery_photos (tv_at desc) where on_tv;

commit;
