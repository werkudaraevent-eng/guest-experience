-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization (the owner runs it).
-- Main WAM, Kiriman spesial (owner's decision, 23 Dec 2026): the Undangan Award Night and WAM Wrapped go out
-- from Admin WAM 2026 as a notification, then wait on Beranda as a special card until the person opens them.
--   mw_special_sends        one row per kiriman (undangan, wrapped): the notification's text, who it goes to,
--                           when (now or a set time), until when the Beranda card stays, and when it went out.
--   mw_special_recipients   who received it (a test to the penguji or the real send), with a running number
--                           for the invitation ("No. 014 / 060"), and when they opened it.
-- Order against the deploy: either order works; before this runs Admin shows "menunggu pembaruan sistem" and
-- Beranda shows no special card (src/lib/server/main-wam/kiriman.ts).
-- Server only (service role): closed to anon and authenticated.
-- ROLLBACK (by hand): drop table public.mw_special_recipients; drop table public.mw_special_sends;
begin;

create table if not exists public.mw_special_sends (
  kind text primary key check (kind in ('undangan', 'wrapped')),
  title text not null default '' check (char_length(title) <= 80),
  body text not null default '' check (char_length(body) <= 200),
  audience text not null default 'penguji' check (audience in ('penguji', 'semua')),
  send_at timestamptz,
  card_until timestamptz,
  sent_at timestamptz,
  sent_count integer not null default 0,
  test_sent_at timestamptz,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.employees (id) on delete set null
);
create index if not exists mw_special_sends_updated_by on public.mw_special_sends (updated_by);

create table if not exists public.mw_special_recipients (
  kind text not null references public.mw_special_sends (kind) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  seq integer not null,
  test boolean not null default false,
  sent_at timestamptz not null default now(),
  opened_at timestamptz,
  primary key (kind, employee_id)
);
-- Every foreign key has an index led by it (audit L1).
create index if not exists mw_special_recipients_employee on public.mw_special_recipients (employee_id);

insert into public.mw_special_sends (kind, title, body, audience)
values
  ('undangan', 'Undanganmu sudah tiba', 'Award Night malam ini pukul 18.00. Buka amplopmu di aplikasi WAM.', 'penguji'),
  ('wrapped', 'WAM 2026 Wrapped-mu siap', 'Empat hari di Kota Batu, terangkum khusus untukmu.', 'penguji')
on conflict (kind) do nothing;

alter table public.mw_special_sends enable row level security;
alter table public.mw_special_recipients enable row level security;
revoke all on public.mw_special_sends from public, anon, authenticated;
revoke all on public.mw_special_recipients from public, anon, authenticated;
grant select, insert, update, delete on public.mw_special_sends to service_role;
grant select, insert, update, delete on public.mw_special_recipients to service_role;

commit;
