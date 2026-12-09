-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- Journey Hosting, short guest addresses (9 Dec 2026): /k/maju1012-k7q2mx beside the 32-hex token.
-- code = who and which day (first word of the guest or company, day and month) and six random
-- characters (src/lib/hosting/code.ts, made by the app, which retries on a clash). The long token
-- stays: links already sent keep working. A guest made before this has no code and keeps its token.
-- Runs after 202612080009_hosting.sql.
--
-- ROLLBACK (by hand):
--   alter table public.hosting_guests drop column if exists code;
--   then restore hosting_create_visit of 202612080009 (no code).
begin;

alter table public.hosting_guests add column if not exists code text;
alter table public.hosting_guests drop constraint if exists hosting_guests_code_check;
alter table public.hosting_guests add constraint hosting_guests_code_check
  check (code is null or code ~ '^[a-z]{2,6}[0-9]{4}-[a-hj-km-np-z2-9]{6}$');
create unique index if not exists hosting_guests_by_code on public.hosting_guests (code) where code is not null;

-- hosting_create_visit again, now taking each guest's code (null when none is given).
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

  insert into public.hosting_guests (visit_id, sort_order, name, phone, phone_key, contact, people, position, code)
  select v_id, (g.ord - 1)::smallint, btrim(g.item->>'name'), coalesce(g.item->>'phone', ''), coalesce(g.item->>'phoneKey', ''),
    coalesce(btrim(g.item->>'contact'), ''), nullif(g.item->>'people', '')::integer, coalesce(btrim(g.item->>'position'), ''),
    nullif(g.item->>'code', '')
  from jsonb_array_elements(p_guests) with ordinality as g(item, ord);

  insert into public.hosting_log (visit_id, text, actor_id)
  values (v_id, 'Kunjungan dibuat oleh ' || v_name, p_owner);
  return v_id;
end $$;
revoke all on function public.hosting_create_visit(uuid, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.hosting_create_visit(uuid, jsonb, jsonb) to service_role;

commit;
