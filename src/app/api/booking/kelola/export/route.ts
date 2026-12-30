import { bookingSheet, filterBookings, manageRange } from "@/lib/booking/manage-filter";
import { wibDate } from "@/lib/pra-wam/appraisal";
import { officeRange, requireFacilityManager } from "@/lib/server/booking/bookings";
import { handle } from "@/lib/server/http";
import { sameOriginRead } from "@/lib/server/pra-wam/hr-lock";
import { requireApiMember } from "@/lib/server/pra-wam/session";
import { writeXlsx } from "@/lib/server/xlsx-write";

export const dynamic = "force-dynamic";

/** GET with Semua booking's filter: the same bookings as .xlsx (administration staff only, it names guests). */
export async function GET(request: Request) {
  return handle(async () => {
    const member = await requireApiMember();
    requireFacilityManager(member);
    sameOriginRead(request);
    const filters = Object.fromEntries(new URL(request.url).searchParams);
    const { from, to } = manageRange(filters, wibDate(new Date().toISOString()));
    const { rooms, bookings } = await officeRange(from, to, member);
    return new Response(new Uint8Array(writeXlsx([bookingSheet(filterBookings(bookings, filters), rooms)])), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="booking-ruangan-${from}_${to}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
