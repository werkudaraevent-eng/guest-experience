import { AllBookingsView } from "@/components/booking/AllBookingsView";
import { filterBookings, manageRange, type ManageFilters } from "@/lib/booking/manage-filter";
import { wibDate } from "@/lib/pra-wam/appraisal";
import { bookingPath } from "@/lib/routes";
import { officeRange } from "@/lib/server/booking/bookings";
import { requireBookingManagePage } from "@/lib/server/booking/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Semua booking" };

/**
 * Kelola → Semua booking: every booking from one day to another (two weeks from today by default,
 * at most six weeks), searched by activity or name, by room, internal or eksternal. Cancelling
 * someone's asks for a reason the booker reads; changing one opens it on the schedule.
 * "Unduh Excel" gives the bookings on screen as a file (30 Dec 2026, for the secretaries).
 */
export default async function AllBookings({ searchParams }: { searchParams: Promise<ManageFilters> }) {
  const filters = await searchParams;
  const member = await requireBookingManagePage(bookingPath.manageBookings(filters));
  const { from, to, cut } = manageRange(filters, wibDate(new Date().toISOString()));
  const { rooms, bookings } = await officeRange(from, to, member);
  return <AllBookingsView filters={filters} from={from} to={to} cut={cut} shown={filterBookings(bookings, filters)} rooms={rooms} />;
}
