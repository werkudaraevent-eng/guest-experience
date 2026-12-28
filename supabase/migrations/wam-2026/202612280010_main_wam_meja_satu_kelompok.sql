-- Main WAM (acara WAM 2026): Award Night tables hold one whole kelompok (owner, 28 Dec 2026), so a table takes up to
-- 12 guests instead of 8 (AWARD_SEAT_MAX in src/lib/main-wam/award-seating.ts).
-- Additive and safe to run again: it only widens the check, no row changes. The six tables themselves are dealt from
-- Admin WAM 2026 (Meja Award Night, Bagikan otomatis) after both this and the release.
-- Order against the deploy: either order works; until this runs, Bagikan otomatis is refused and the old plan stays.
-- ROLLBACK (by hand, only when no seat is past 8): the same two statements with "between 1 and 8".
begin;

alter table public.mw_award_seats drop constraint if exists mw_award_seats_seat_check;
alter table public.mw_award_seats add constraint mw_award_seats_seat_check check (seat between 1 and 12);

commit;
