"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CalendarPlus, ChevronRight, Clock, DoorOpen, Handshake, Text, User, Users, X } from "lucide-react";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import css from "@/components/pra-wam/book-calendar.module.css";
import { useConfirm } from "@/components/pra-wam/ConfirmDialog";
import styles from "@/components/pra-wam/pra-wam.module.css";
import room from "./room.module.css";
import { Sheet } from "@/components/pra-wam/Sheet";
import { Notice } from "@/components/ui";
import { audienceLabels, type OfficeBooking } from "@/lib/booking/rules";
import { bookingWhere, clockLabel, dayLabel, wibDate, wibTime, type Room } from "@/lib/pra-wam/appraisal";
import { bookingApi } from "@/lib/routes";
import { BookButton, useRoomBooking } from "./RoomBooking";

export const spanOf = (booking: { startsAt: string; endsAt: string }) => `${clockLabel(wibTime(booking.startsAt))}–${clockLabel(wibTime(booking.endsAt))}`;
const shortDate = (date: string) => new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));

/**
 * Agenda → Booking saya, as Pra WAM's: a row per booking the person made or is invited to, soonest
 * first; a tap opens it in a sheet with Ubah and Batalkan. `open` (?booking=) opens one on arrival.
 */
export function MyBookings({ bookings, rooms, now: serverNow, open }: { bookings: OfficeBooking[]; rooms: Room[]; now: string; open?: string }) {
  const router = useRouter();
  const { book } = useRoomBooking();
  const [confirm, confirmDialog] = useConfirm();
  const [now, setNow] = useState(() => new Date(serverNow));
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(timer); }, []);
  const [shown, setShown] = useState<string | null>(open ?? null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  // Good news goes away by itself; a problem stays until closed.
  useEffect(() => {
    if (notice?.tone !== "success") return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const booking = bookings.find(item => item.id === shown);
  const ended = !!booking && new Date(booking.endsAt) <= now;
  const running = !!booking && !ended && new Date(booking.startsAt) <= now;
  // A WAM booking is also a session there: it is changed and cancelled in WAM.
  const editable = !!booking && booking.mine && !ended && booking.source === "kantor" && !booking.isSession;

  async function cancel(item: OfficeBooking) {
    if (!(await confirm({
      title: "Batalkan booking?",
      body: `"${item.title}", ${dayLabel(wibDate(item.startsAt))}, ${spanOf(item)}, ${bookingWhere(item, rooms)}. Ruangan langsung bisa dipesan orang lain.`,
      confirmLabel: "Batalkan booking", danger: true,
    }))) return;
    setBusy(true); setNotice(null);
    try {
      const result = await praWamRequest(bookingApi.bookings(item.id), { method: "DELETE", json: { reason: "" } });
      setShown(null); setNotice({ tone: "success", text: result.message }); router.refresh();
    } catch (error) { setShown(null); setNotice({ tone: "error", text: errorText(error) }); } finally { setBusy(false); }
  }

  return <>
    {confirmDialog}
    <p className={styles.sectionLabel}>Booking saya</p>
    {bookings.length === 0 ? <div className={styles.emptyRow}>
      <span className={styles.tile} aria-hidden><CalendarPlus /></span>
      <p>Belum ada booking yang kamu pesan atau ikuti dari hari ini ke depan.</p>
      <BookButton className="button button--secondary">Book ruang</BookButton>
    </div> : <ul className={css.mineList}>{bookings.map(item => <li key={item.id}>
      <button type="button" className={`${css.mineRow} ${item.mine ? css.mine : css.busy}`} onClick={() => setShown(item.id)} aria-haspopup="dialog">
        <span className={`${css.when} ${room.date}`}><b>{shortDate(wibDate(item.startsAt))}</b>{spanOf(item)}</span>
        <span className={css.what}>
          <strong>{item.title}</strong>
          <small>{bookingWhere(item, rooms)} · {item.mine ? "Kamu pemesannya" : `Dipesan ${item.bookedBy.name}`}</small>
        </span>
        <ChevronRight className={css.rowIcon} aria-hidden />
      </button>
    </li>)}</ul>}

    {booking && <Sheet open onClose={() => setShown(null)} title={booking.title} subtitle={`${dayLabel(wibDate(booking.startsAt))} · ${spanOf(booking)} WIB`} footer={editable ? <>
      <button type="button" className="button button--secondary" disabled={busy} onClick={() => { setShown(null); book({ edit: booking.id }); }}>Ubah</button>
      <button type="button" className={`button button--secondary ${styles.dangerQuiet}`} disabled={busy} onClick={() => void cancel(booking)}>{busy ? "Membatalkan…" : "Batalkan"}</button>
    </> : undefined}>
      <span className={`${css.tag} ${booking.mine ? css.mine : css.busy}`}>{booking.mine ? "Booking kamu" : "Kamu diajak"}{ended ? " · selesai" : running ? " · sedang berlangsung" : ""}</span>
      <dl className={css.facts}>
        <div><DoorOpen aria-hidden /><dt>Ruangan</dt><dd>{bookingWhere(booking, rooms)}</dd></div>
        <div><Clock aria-hidden /><dt>Waktu</dt><dd>{dayLabel(wibDate(booking.startsAt))}<small>{spanOf(booking)} WIB</small></dd></div>
        <div><User aria-hidden /><dt>Pemesan</dt><dd>{booking.mine ? "Kamu" : booking.bookedBy.name}{booking.createdBy ? <small>Dibuat oleh {booking.createdBy}</small> : null}</dd></div>
        {booking.participants && <div><Users aria-hidden /><dt>Partisipan</dt><dd>{booking.participants.length ? booking.participants.map(person => person.name).join(", ") : "Tanpa partisipan lain"}</dd></div>}
        {booking.source === "kantor" && <div><Handshake aria-hidden /><dt>Untuk siapa</dt><dd>{audienceLabels[booking.audience]}{booking.externalNote ? <small>{booking.externalNote}</small> : null}</dd></div>}
        {booking.description && <div><Text aria-hidden /><dt>Deskripsi</dt><dd>{booking.description}</dd></div>}
      </dl>
      {booking.mine && !ended && !editable && <p className={css.sheetNote}>Booking ini dibuat di aplikasi WAM, jadi diubah dan dibatalkan dari sana.</p>}
    </Sheet>}

    {notice && <div className={css.toast}>
      <Notice tone={notice.tone}>{notice.text}</Notice>
      <button type="button" className={css.toastClose} onClick={() => setNotice(null)} aria-label="Tutup pesan"><X aria-hidden /></button>
    </div>}
  </>;
}
