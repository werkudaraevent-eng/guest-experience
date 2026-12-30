import { OpenBooking } from "@/components/booking/RoomBooking";
import { RoomTimeline } from "@/components/booking/RoomTimeline";
import { ScreenHead } from "@/components/pra-wam/ScreenHead";
import { wibDate } from "@/lib/pra-wam/appraisal";
import { bookingPath } from "@/lib/routes";
import { officeDay } from "@/lib/server/booking/bookings";
import { openDates } from "@/lib/server/booking/form";
import { requireBookingPage } from "@/lib/server/booking/session";
import { memberDepartments } from "@/lib/server/pra-wam/appraisal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Timeline" };

const ID = /^[0-9a-f-]{36}$/;

/** Timeline: the month and every room on the day picked, from today to 30 days ahead. ?new= (a room) and ?edit= open the form. */
export default async function TimelinePage({ searchParams }: { searchParams: Promise<{ date?: string; new?: string; edit?: string }> }) {
  const search = await searchParams;
  const member = await requireBookingPage(bookingPath.rooms(search));
  const now = new Date();
  const dates = openDates(now);
  const date = search.date && dates.includes(search.date) ? search.date : dates[0];
  const [day, departments] = await Promise.all([officeDay(date, member), memberDepartments(member.id).catch(() => [])]);
  const ask = search.edit && ID.test(search.edit) ? { edit: search.edit } : search.new ? { date, room: ID.test(search.new) ? search.new : undefined } : null;
  return <>
    <ScreenHead title="Timeline" lead="Ketuk tanggal untuk melihat ruangan dan booking di hari itu." />
    <RoomTimeline first={{ date, ...day }} today={wibDate(now.toISOString())} dates={dates} departments={departments} now={now.toISOString()} />
    {ask && <OpenBooking ask={ask} />}
  </>;
}
