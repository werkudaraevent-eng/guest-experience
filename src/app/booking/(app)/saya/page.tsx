import Link from "next/link";
import { Plus } from "lucide-react";
import { MyBookings } from "@/components/booking/MyBookings";
import { BookButton } from "@/components/booking/RoomBooking";
import { ScreenHead } from "@/components/pra-wam/ScreenHead";
import { wibDate } from "@/lib/pra-wam/appraisal";
import { bookingPath } from "@/lib/routes";
import { myOfficeBookings } from "@/lib/server/booking/bookings";
import { requireBookingPage } from "@/lib/server/booking/session";
import { listRooms } from "@/lib/server/pra-wam/appraisal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Agenda" };

/** Agenda: what the person booked or is invited to, from today on, from this app and from WAM; ?booking= opens one. */
export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ booking?: string }> }) {
  const { booking } = await searchParams;
  const member = await requireBookingPage(booking ? bookingPath.booking(booking) : bookingPath.mine);
  const now = new Date();
  const [bookings, rooms] = await Promise.all([myOfficeBookings(member, wibDate(now.toISOString())), listRooms()]);
  return <>
    <ScreenHead title="Agenda" lead={<>Pilih tanggal di <Link href={bookingPath.rooms()}>kalender Timeline</Link> untuk booking pada hari itu, atau ketuk Book ruang.</>}
      actions={<BookButton><Plus size={18} aria-hidden /> Book ruang</BookButton>} />
    <MyBookings key={booking ?? ""} bookings={bookings} rooms={rooms} now={now.toISOString()} open={booking} />
  </>;
}
