-- LOCAL REVIEW ONLY. Apply to a remote database only with separate authorization.
-- "Tambah jawaban" (2 Dec 2026): the committee records an answer for a guest who answered by phone,
-- by chat or in person, so the BEO counts them. Such an answer is marked as entered by the
-- committee. When the guest later answers through their own personal link, the answer is theirs
-- again. The app inserts with the service role, as it reads.
begin;

alter table public.rsvps
  add column source text not null default 'guest' check (source in ('guest', 'admin'));

-- submit_invitation_rsvp updates the row in place with the guest's new request hash.
create or replace function public.rsvps_source_follows_guest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.request_hash is distinct from old.request_hash and new.source = old.source then new.source := 'guest'; end if;
  return new;
end $$;

create trigger rsvps_source_follows_guest before update on public.rsvps
  for each row execute function public.rsvps_source_follows_guest();

commit;
