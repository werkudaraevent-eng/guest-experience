import Link from "next/link";
import { FileSpreadsheet, Search } from "lucide-react";
import type { ManageFilters } from "@/lib/booking/manage-filter";
import type { OfficeBooking } from "@/lib/booking/rules";
import type { Room } from "@/lib/pra-wam/appraisal";
import { bookingApi, bookingPath } from "@/lib/routes";
import { BookingList } from "./BookingList";
import css from "./booking.module.css";

/** Kelola → Semua booking as it looks: the filter, how many it leaves with their Excel file, and the list. */
export function AllBookingsView({ filters, from, to, cut, shown, rooms }: { filters: ManageFilters; from: string; to: string; cut: boolean; shown: OfficeBooking[]; rooms: Room[] }) {
  return <>
    <form method="get" className={css.filters} aria-label="Saring booking">
      <div className={css.field}><label className={css.label} htmlFor="f-q"><Search size={18} aria-hidden />Cari</label>
        <input id="f-q" name="q" className={css.control} defaultValue={filters.q ?? ""} placeholder="Kegiatan, nama, departemen, tamu" /></div>
      <div className={css.field}><label className={css.label} htmlFor="f-from">Dari</label>
        <input id="f-from" name="dari" type="date" className={css.control} defaultValue={from} /></div>
      <div className={css.field}><label className={css.label} htmlFor="f-to">Sampai</label>
        <input id="f-to" name="sampai" type="date" className={css.control} defaultValue={to} /></div>
      <div className={css.field}><label className={css.label} htmlFor="f-room">Ruangan</label>
        <select id="f-room" name="ruang" className={css.control} defaultValue={filters.ruang ?? ""}>
          <option value="">Semua ruangan</option>{rooms.filter(room => room.bookable).map(room => <option key={room.id} value={room.id}>{room.name}</option>)}
        </select></div>
      <div className={css.field}><label className={css.label} htmlFor="f-for">Untuk</label>
        <select id="f-for" name="untuk" className={css.control} defaultValue={filters.untuk ?? ""}>
          <option value="">Semua</option><option value="internal">Internal</option><option value="eksternal">Eksternal</option>
        </select></div>
      <div className={css.filterActs}>
        <button type="submit" className={css.btn}>Terapkan</button>
        <Link href={bookingPath.manageBookings()} className={css.btnQuiet}>Hapus saringan</Link>
      </div>
    </form>
    <div className={css.head}>
      <p className={css.lead} role="status">{shown.length} booking{cut ? " · rentang dipotong menjadi enam minggu" : ""}.</p>
      {/* A plain link: the browser saves the file, and the filter applied above goes with it. */}
      {shown.length > 0 && <a href={bookingApi.manageExport({ ...filters, dari: from, sampai: to })} download className={css.btnQuiet}><FileSpreadsheet size={18} aria-hidden />Unduh Excel</a>}
    </div>
    <BookingList bookings={shown} rooms={rooms} empty="Tidak ada booking yang cocok." />
  </>;
}
