-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Journey Hosting (decided 8 Dec 2026): the phone app where the committee fills in an office visit
-- (the event and the guests) and HR/GA read and prepare it. Until now the prototype
-- (/dev-preview/hosting) kept made-up visits in memory; this gives them a place that every Journey
-- app shares: the owner is an employee (employees.id, the same person WAM, HR, Booking and Coffee
-- sign in as), and the Admin part follows the person's job or the 'hosting' admin grant.
--   1. hosting_visits: one row per visit; the owner's name is copied onto it, so last month's list
--      never changes when Data karyawan does. details = the longer notes of src/lib/hosting/fields.ts,
--      tv = what the lobby TV shows (design, name, line, thanks; the photo is only an app address).
--   2. hosting_guests: one row per guest or company, in order. phone_key is the number in the
--      62... form, how a returning guest is recognised across visits. food = the answer on the full
--      invitation (needs, allergy, other). Phone numbers are read only by the owner and HR/GA
--      (decided 8 Dec 2026), enforced on the server (src/lib/server/hosting). token = the guest's own
--      address (/k/<token>, 32 hex, unguessable): it opens only that guest's invitation, the same
--      visit page as an event's (Welcome), where they answer (rsvp ya/tidak, food) and where "Dibuka"
--      comes from. reply = the rest of what they sent with the answer (their company, how many come,
--      the names, access needs), as one object, read only by the owner and HR/GA.
--   3. hosting_log: what happened to a visit (made, sent, GA told, arrived, edits), newest first in Admin.
--   4. hosting_settings: one row, the GA WhatsApp group link and the short-answer lists GA/HR keep.
--   5. hosting_create_visit: the visit, its guests and its first log line in one transaction.
--   6. admin_grants.apps gains 'hosting' (whoever should open Admin Hosting without being HR/GA by job).
-- Server only, like every pw_* table: RLS on, no policy, service_role alone.
--
-- ROLLBACK (by hand):
--   drop function if exists public.hosting_create_visit(uuid, jsonb, jsonb);
--   drop table if exists public.hosting_log, public.hosting_guests, public.hosting_visits, public.hosting_settings;
--   update public.admin_grants set apps = array_remove(apps, 'hosting');
--   then restore the check of 202612040001 without 'hosting'.
begin;

create table if not exists public.hosting_visits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.employees (id) on delete restrict,
  owner_name text not null check (char_length(btrim(owner_name)) between 1 and 150),
  title text not null check (char_length(btrim(title)) between 1 and 150),
  visit_date date not null,
  start_time text not null check (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  end_time text not null default '' check (end_time = '' or end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  place text not null default 'Kantor Werkudara' check (char_length(btrim(place)) between 1 and 200),
  pic text not null check (char_length(btrim(pic)) between 1 and 150),
  mode text not null default 'orang' check (mode in ('orang', 'perusahaan')),
  minisite text not null default 'panduan' check (minisite in ('tidak', 'panduan', 'lengkap')),
  purpose text not null default '' check (char_length(purpose) <= 500),
  meal text not null default 'tidak' check (meal in ('tidak', 'kopi', 'siang')),
  meal_note text not null default '' check (char_length(meal_note) <= 300),
  companions text not null default '' check (char_length(companions) <= 300),
  first_visit text not null default '' check (first_visit in ('', 'ya', 'tidak')),
  company text not null default '' check (char_length(company) <= 150),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  tv jsonb not null default '{}'::jsonb check (jsonb_typeof(tv) = 'object'),
  ga_sent boolean not null default false,
  status text not null default 'aktif' check (status in ('aktif', 'batal')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hosting_visits_by_day on public.hosting_visits (visit_date, start_time) where status = 'aktif';
create index if not exists hosting_visits_by_owner on public.hosting_visits (owner_id, visit_date);

create table if not exists public.hosting_guests (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.hosting_visits (id) on delete cascade,
  sort_order smallint not null check (sort_order between 0 and 99),
  name text not null check (char_length(btrim(name)) between 1 and 150),
  phone text not null default '' check (char_length(phone) <= 30),
  phone_key text not null default '' check (char_length(phone_key) <= 20),
  contact text not null default '' check (char_length(contact) <= 150),
  people integer check (people is null or people between 1 and 500),
  position text not null default '' check (char_length(position) <= 150),
  state text not null default 'belum' check (state in ('belum', 'terkirim', 'dibuka', 'hadir')),
  food jsonb check (food is null or jsonb_typeof(food) = 'object'),
  token text not null unique default replace(gen_random_uuid()::text, '-', '') check (token ~ '^[0-9a-f]{32}$'),
  rsvp text not null default '' check (rsvp in ('', 'ya', 'tidak')),
  rsvp_at timestamptz,
  reply jsonb check (reply is null or jsonb_typeof(reply) = 'object'),
  sent_at timestamptz,
  opened_at timestamptz,
  arrived_at timestamptz,
  unique (visit_id, sort_order)
);
create index if not exists hosting_guests_by_phone on public.hosting_guests (phone_key) where phone_key <> '';

create table if not exists public.hosting_log (
  id bigint generated always as identity primary key,
  visit_id uuid not null references public.hosting_visits (id) on delete cascade,
  at timestamptz not null default now(),
  text text not null check (char_length(btrim(text)) between 1 and 300),
  actor_id uuid references public.employees (id) on delete set null
);
create index if not exists hosting_log_by_visit on public.hosting_log (visit_id, at);

create table if not exists public.hosting_settings (
  id smallint primary key default 1 check (id = 1),
  ga_group text not null default '' check (char_length(ga_group) <= 200),
  relations text[] not null default array['Klien', 'Calon klien', 'Partner', 'Rekanan', 'Lainnya'],
  venues text[] not null default array['Limasan'],
  updated_at timestamptz
);
insert into public.hosting_settings (id) values (1) on conflict (id) do nothing;

-- A visit, its guests and its first log line, all or nothing. p_visit and p_guests are checked on
-- the server first (src/lib/hosting/schemas.ts); the table checks stay as the last wall.
create or replace function public.hosting_create_visit(p_owner uuid, p_visit jsonb, p_guests jsonb)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text;
  v_id uuid;
begin
  select full_name into v_name from public.employees where id = p_owner and active;
  if v_name is null then raise exception 'HOSTING_NOT_EMPLOYEE'; end if;
  if jsonb_typeof(p_guests) <> 'array' or jsonb_array_length(p_guests) not between 1 and 10 then raise exception 'HOSTING_INVALID'; end if;

  insert into public.hosting_visits (owner_id, owner_name, title, visit_date, start_time, end_time, place, pic, mode, minisite, company, first_visit, details)
  values (
    p_owner, v_name,
    btrim(p_visit->>'title'), (p_visit->>'date')::date, p_visit->>'time', coalesce(p_visit->>'endTime', ''),
    coalesce(nullif(btrim(p_visit->>'place'), ''), 'Kantor Werkudara'), coalesce(nullif(btrim(p_visit->>'pic'), ''), v_name),
    coalesce(p_visit->>'mode', 'orang'), coalesce(p_visit->>'minisite', 'panduan'),
    coalesce(btrim(p_visit->>'company'), ''), coalesce(p_visit->>'firstVisit', ''),
    coalesce(p_visit->'details', '{}'::jsonb)
  ) returning id into v_id;

  insert into public.hosting_guests (visit_id, sort_order, name, phone, phone_key, contact, people, position)
  select v_id, (g.ord - 1)::smallint, btrim(g.item->>'name'), coalesce(g.item->>'phone', ''), coalesce(g.item->>'phoneKey', ''),
    coalesce(btrim(g.item->>'contact'), ''), nullif(g.item->>'people', '')::integer, coalesce(btrim(g.item->>'position'), '')
  from jsonb_array_elements(p_guests) with ordinality as g(item, ord);

  insert into public.hosting_log (visit_id, text, actor_id)
  values (v_id, 'Kunjungan dibuat oleh ' || v_name, p_owner);
  return v_id;
end $$;

alter table public.hosting_visits enable row level security;
alter table public.hosting_guests enable row level security;
alter table public.hosting_log enable row level security;
alter table public.hosting_settings enable row level security;
revoke all on public.hosting_visits, public.hosting_guests, public.hosting_log, public.hosting_settings from public, anon, authenticated;
grant select, insert, update, delete on public.hosting_visits, public.hosting_guests, public.hosting_log, public.hosting_settings to service_role;
revoke all on function public.hosting_create_visit(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.hosting_create_visit(uuid, jsonb, jsonb) to service_role;

-- The apps check of 202612040001 plus 'hosting' (Admin Hosting for someone who is not HR/GA by job).
alter table public.admin_grants drop constraint if exists admin_grants_apps_check;
alter table public.admin_grants add constraint admin_grants_apps_check
  check (apps <@ array['acara', 'friday_sharing', 'your_visit', 'wam', 'kuesioner', 'tv', 'wellbeing', 'wam_acara', 'hr', 'coffee', 'karyawan', 'hosting']::text[]);

commit;
