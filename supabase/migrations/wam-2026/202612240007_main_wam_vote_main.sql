-- Vote umum (FigCraft 21b) di aplikasi: penjaga waktu pada mw_vote_ballots.
-- Satu penilaian per orang per sesi sudah dijaga primary key (session_id, option_id, voter_id) dari
-- 202612190003. Yang ditambah di sini: nilai hanya diterima selama sesi berstatus 'dibuka' dan belum
-- lewat closes_at, menurut jam server database (server aplikasi juga memeriksa, ini lapis kedua untuk
-- penilaian yang tiba tepat saat sesi ditutup). Aman dijalankan ulang.

create index if not exists mw_vote_ballots_session_voter_idx on public.mw_vote_ballots (session_id, voter_id);

create or replace function public.mw_vote_ballot_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_closes timestamptz;
begin
  select status, closes_at into v_status, v_closes
  from public.mw_vote_sessions
  where id = new.session_id;

  if v_status is distinct from 'dibuka' or (v_closes is not null and now() > v_closes) then
    raise exception 'VOTE_CLOSED' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.mw_vote_options o where o.id = new.option_id and o.session_id = new.session_id
  ) then
    raise exception 'VOTE_OPTION_MISMATCH' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.mw_vote_ballot_guard() from public, anon, authenticated;

drop trigger if exists mw_vote_ballot_guard on public.mw_vote_ballots;
create trigger mw_vote_ballot_guard
  before insert or update on public.mw_vote_ballots
  for each row execute function public.mw_vote_ballot_guard();
