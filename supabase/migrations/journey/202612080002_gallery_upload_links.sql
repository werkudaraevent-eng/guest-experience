-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Upload links for the event gallery: an admin makes a link per event (and per person or purpose) so the
-- committee or a photographer can upload from a phone without signing in. The link is the secret; it opens
-- uploading for this one event only, inside its dates and photo limit, and can be switched off at any time.
-- Also one setting per event: whether guests see the gallery at all.
begin;

create table public.gallery_upload_links (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{43}$'),
  active boolean not null default true,
  starts_at timestamptz,
  expires_at timestamptz,
  max_photos integer check (max_photos is null or max_photos between 1 and 2000),
  -- true: photos from this link go straight to "ready" (shown to guests); false: they wait for review.
  auto_publish boolean not null default false,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gallery_upload_links_event on public.gallery_upload_links (event_id, created_at);

alter table public.gallery_photos add column upload_link_id uuid references public.gallery_upload_links(id) on delete set null;
create index gallery_photos_link on public.gallery_photos (upload_link_id) where upload_link_id is not null;

create table public.gallery_settings (
  event_id uuid primary key references public.events(id) on delete cascade,
  guests_see_gallery boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.gallery_upload_links enable row level security;
alter table public.gallery_settings enable row level security;
revoke all on public.gallery_upload_links, public.gallery_settings from public, anon, authenticated;
grant select, insert, update, delete on public.gallery_upload_links, public.gallery_settings to service_role;

commit;
