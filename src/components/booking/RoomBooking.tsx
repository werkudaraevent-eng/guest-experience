"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, Plus } from "lucide-react";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import form from "@/components/pra-wam/booking-form.module.css";
import styles from "@/components/pra-wam/pra-wam.module.css";
import { Sheet } from "@/components/pra-wam/Sheet";
import { Notice } from "@/components/ui";
import { dayLabel } from "@/lib/pra-wam/appraisal";
import { bookingApi } from "@/lib/routes";
import type { RoomFormData } from "@/lib/server/booking/form";
import { RoomForm, type SavedBooking } from "./RoomForm";

export type RoomAsk = { date?: string; room?: string; edit?: string };

/*
 * Book ruang from anywhere (30 Des 2026): the form opens as a sheet over the page, as Pra WAM's
 * BookSheet. It lives in the frame, above the pages, so the "tersimpan" screen stays while the page
 * under it is read again (before, a page that was drawn afresh took the message with it).
 */
const Context = createContext<{ book: (ask?: RoomAsk) => void; round: number }>({ book: () => undefined, round: 0 });
/** `book` opens the form; `round` goes up after every booking saved, for lists read in the browser. */
export const useRoomBooking = () => useContext(Context);

export function RoomBookingProvider({ meId, children }: { meId: string; children: ReactNode }) {
  const router = useRouter();
  const [ask, setAsk] = useState<(RoomAsk & { key: number }) | null>(null);
  const [round, setRound] = useState(0);
  const book = useCallback((next: RoomAsk = {}) => setAsk(current => ({ ...next, key: (current?.key ?? 0) + 1 })), []);
  return <Context.Provider value={{ book, round }}>
    {children}
    {ask && <BookingSheet key={ask.key} ask={ask} meId={meId} onClose={() => setAsk(null)} onAgain={() => book({ date: ask.date })}
      onSaved={() => { setRound(value => value + 1); router.refresh(); }} />}
  </Context.Provider>;
}

function BookingSheet({ ask, meId, onClose, onSaved, onAgain }: { ask: RoomAsk; meId: string; onClose: () => void; onSaved: () => void; onAgain: () => void }) {
  const [data, setData] = useState<RoomFormData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedBooking | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { date, room, edit } = ask;
  useEffect(() => {
    let live = true;
    praWamRequest<RoomFormData>(bookingApi.form(edit ? { edit } : { date, room }))
      .then(result => { if (live) { setData(result.data); setError(null); } })
      .catch(problem => { if (live) setError(errorText(problem)); });
    return () => { live = false; };
  }, [date, room, edit, attempt]);

  const title = edit ? "Ubah booking" : "Book ruang";
  if (saved) return <Sheet open onClose={onClose} title={edit ? "Booking diubah" : "Booking tersimpan"} footer={<>
    <button type="button" className="button button--secondary" onClick={onClose}>Tutup</button>
    {!edit && <button type="button" className="button button--primary" onClick={onAgain}><Plus size={18} aria-hidden /> Book lagi</button>}
  </>}>
    <div className={form.done}>
      <CheckCircle2 className={form.doneIcon} aria-hidden />
      <p role="status">{saved.message}</p>
      <dl className={form.doneFacts}>
        <div><dt>Kegiatan</dt><dd>{saved.title}</dd></div>
        <div><dt>Waktu</dt><dd>{saved.when}</dd></div>
        <div><dt>Ruangan</dt><dd>{saved.room}</dd></div>
      </dl>
    </div>
  </Sheet>;
  if (!data) return <Sheet open onClose={onClose} title={title}>
    {error ? <><Notice tone="error">{error}</Notice><div className={styles.actions}><button type="button" className="button button--secondary" onClick={() => { setError(null); setAttempt(attempt + 1); }}>Coba lagi</button></div></>
      : <p role="status" className={styles.meta}>Memuat form booking…</p>}
  </Sheet>;
  return <RoomForm data={data} meId={meId} onSaved={result => { setSaved(result); onSaved(); }}
    frame={(body, footer) => <Sheet open onClose={onClose} wide title={title} footer={footer}
      subtitle={data.moved ? `${dayLabel(data.moved)} tidak bisa dibooking; dipilih ${dayLabel(data.initial.date)}.` : "Yang tersimpan lebih dulu yang mendapat ruang."}>{body}</Sheet>} />;
}

/** A button that opens the form, for pages drawn on the server. */
export function BookButton({ ask, className = "button button--primary", children }: { ask?: RoomAsk; className?: string; children: ReactNode }) {
  const { book } = useRoomBooking();
  return <button type="button" className={className} aria-haspopup="dialog" onClick={() => book(ask)}>{children}</button>;
}

/** Opens the form once on arrival, for an address that asks for it (?new, ?edit). */
export function OpenBooking({ ask }: { ask: RoomAsk }) {
  const { book } = useRoomBooking();
  const { date, room, edit } = ask;
  useEffect(() => {
    const timer = setTimeout(() => {
      book({ date, room, edit });
      window.history.replaceState(null, "", window.location.pathname);
    }, 0);
    return () => clearTimeout(timer);
  }, [book, date, room, edit]);
  return null;
}
