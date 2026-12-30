"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, DoorOpen, Handshake, Pencil, User, Users, X } from "lucide-react";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import type { OfficeBooking } from "@/lib/booking/rules";
import { bookingWhere, clockLabel, dayLabel, wibDate, wibTime } from "@/lib/pra-wam/appraisal";
import { bookingApi, bookingPath, praWamPath } from "@/lib/routes";
import css from "./booking.module.css";

/**
 * Kelola → Semua booking: everyone's bookings as a list, by day, with the booker's full name, to
 * change or cancel. A booking made in WAM is also a WAM session, so it is changed and cancelled
 * there; here one's own only links to it. (One's own list is MyBookings.)
 */
export function BookingList({ bookings, rooms, empty }: { bookings: OfficeBooking[]; rooms: { id: string; name: string }[]; empty: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [reason, setReason] = useState("");
  const days = [...new Set(bookings.map(item => wibDate(item.startsAt)))];

  async function cancel(id: string) {
    setBusy(true); setResult(null);
    try {
      const { message } = await praWamRequest(bookingApi.bookings(id), { method: "DELETE", json: { reason } });
      setResult({ ok: true, text: message }); setAsking(null); setReason(""); router.refresh();
    } catch (error) { setResult({ ok: false, text: errorText(error) }); } finally { setBusy(false); }
  }

  return <>
    {result && <p className={result.ok ? css.noteOk : css.noteBad} role={result.ok ? "status" : "alert"}>{result.ok ? <CheckCircle2 size={18} aria-hidden /> : <AlertTriangle size={18} aria-hidden />}{result.text}</p>}
    {!bookings.length && <p className={css.note}>{empty}</p>}
    {days.map(day => <section key={day} aria-label={dayLabel(day)}>
      <h2 className={css.dayTitle}>{dayLabel(day)}</h2>
      <ul className={css.list}>{bookings.filter(item => wibDate(item.startsAt) === day).map(item => {
        const date = wibDate(item.startsAt);
        const office = item.source === "kantor" && !item.isSession;
        const others = item.participants?.length ?? 0;
        return <li key={item.id} className={css.item}>
          <div className={css.itemTime} aria-label={`${clockLabel(wibTime(item.startsAt))} sampai ${clockLabel(wibTime(item.endsAt))}`}>
            {clockLabel(wibTime(item.startsAt))}<small>s.d. {clockLabel(wibTime(item.endsAt))}</small>
          </div>
          <div className={css.itemMain}>
            <h3>{item.title}</h3>
            <div className={css.itemMeta}>
              <span><DoorOpen size={16} aria-hidden />{bookingWhere(item, rooms)}</span>
              <span><User size={16} aria-hidden />{item.bookedBy.fullName ?? item.bookedBy.name}{item.bookedBy.department ? ` · ${item.bookedBy.department}` : ""}</span>
              {item.participants && <span><Users size={16} aria-hidden />{others + 1} orang</span>}
            </div>
            <div className={css.itemTags}>
              {item.audience === "eksternal" && <span className={css.chipWarn}><Handshake size={14} aria-hidden />Eksternal{item.externalNote ? ` · ${item.externalNote}` : ""}</span>}
              {item.isSession ? <span className={css.chipInfo}>Sesi WAM</span> : !office && <span className={css.chipInfo}>Dibuat di WAM</span>}
              {item.createdBy && <span className={css.chip}>Dibuat oleh {item.createdBy}</span>}
            </div>
          </div>
          <div className={css.itemActs}>
            {asking === item.id ? <div className={css.cancelBox}>
              {/* Someone else's booking: the booker reads why. */}
              {!item.mine && <input className={css.control} aria-label="Alasan pembatalan" placeholder="Alasan, dibaca pemesan" maxLength={300} value={reason} onChange={event => setReason(event.target.value)} />}
              <span className={css.hint}>Batalkan booking ini?</span>
              <button type="button" className={css.btnDanger} disabled={busy || (!item.mine && reason.trim().length < 3)} onClick={() => void cancel(item.id)}>{busy ? "Membatalkan…" : "Ya, batalkan"}</button>
              <button type="button" className={css.btnQuiet} disabled={busy} onClick={() => { setAsking(null); setReason(""); }}>Tidak</button>
            </div> : office ? <>
              <Link href={bookingPath.manage(date, item.id)} className={css.btnQuiet}><Pencil size={16} aria-hidden />Ubah</Link>
              <button type="button" className={css.btnDanger} onClick={() => { setAsking(item.id); setResult(null); }}><X size={16} aria-hidden />Batal</button>
            </> : !item.isSession && item.mine && <Link href={praWamPath.appraisal(date, item.id)} className={css.btnQuiet}>Buka di WAM</Link>}
          </div>
        </li>;
      })}</ul>
    </section>)}
  </>;
}
