"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Building2, Check, Clock, DoorOpen, Handshake, Info, Pencil, Send, Users } from "lucide-react";
import { errorText, praWamRequest, PraWamApiError, type Conflict } from "@/components/pra-wam/api";
import { RoomCardList } from "@/components/pra-wam/DayRooms";
import { PeoplePicker } from "@/components/pra-wam/PeoplePicker";
import own from "@/components/pra-wam/appraisal.module.css";
import css from "@/components/pra-wam/booking-form.module.css";
import styles from "@/components/pra-wam/pra-wam.module.css";
import { Button, Notice } from "@/components/ui";
import { audienceLabels, officePeriod, officeRules, withoutMinimum, type OfficeBooking } from "@/lib/booking/rules";
import { alternatives, bookingProblems, clockLabel, clockMinutes, dayLabel, durationLabel, durationsFrom, minutesClock, roomKeptFrom, slotTimes, wibDate, wibInstant, type Person, type Room } from "@/lib/pra-wam/appraisal";
import { roomStatus } from "@/lib/pra-wam/floor-plan";
import { roomCards } from "@/lib/pra-wam/room-card";
import { headcount, isOver, largestCapacity, peopleLabel, roomFit } from "@/lib/pra-wam/room-fit";
import { bookingApi } from "@/lib/routes";
import type { RoomDraft, RoomFormData } from "@/lib/server/booking/form";
import { MonthPicker } from "./MonthPicker";

const STEPS = ["Waktu", "Kegiatan", "Partisipan", "Tempat"] as const;
const SUMMARY = STEPS.length;
/** Which step holds each field, so an error (ours or the server's) opens the right one. */
const FIELD_STEP: Record<string, number> = { date: 0, start: 0, end: 0, title: 1, audience: 1, externalNote: 1, description: 1, participants: 2, roomId: 3 };
const capacityText = (room: Room) => room.capacity ? `Kapasitas ${room.capacity} orang` : "Kapasitas belum diisi";

export type SavedBooking = { message: string; date: string; title: string; when: string; room: string };

/**
 * Booking Ruangan's form (30 Des 2026), step by step as Pra WAM's Book ruang (BookingForm.tsx):
 * Waktu, Kegiatan, Partisipan, Tempat, then a summary; a booking being changed opens on the
 * summary, every step one tap away. What Pra WAM adds for its own meetings is not here (HOD, ITEM,
 * di luar kantor, hours already gone); what the office asks is: Internal or Eksternal, and the guest.
 * A booking already running keeps its day and start (`running`): only its end, room and the rest change.
 */
export function RoomForm({ data, meId, onSaved, frame }: {
  data: RoomFormData; meId: string; onSaved: (saved: SavedBooking) => void;
  /** Places the form and its button row (the submit button points at the form by id). */
  frame: (form: ReactNode, footer: ReactNode) => ReactNode;
}) {
  const { editId, running, dates, people, groups, departments } = data;
  // Booking Ruangan has no fewest-people rule: only the capacity counts.
  const rooms = data.rooms.map(withoutMinimum);
  const [draft, setDraft] = useState(data.initial);
  const [step, setStep] = useState(editId ? SUMMARY : 0);
  // The furthest step reached; once the summary has been seen, Lanjut goes back to it.
  const [furthest, setFurthest] = useState(editId ? SUMMARY : 0);
  const [bookings, setBookings] = useState<OfficeBooking[]>(data.dayBookings);
  const [loadedDate, setLoadedDate] = useState(data.initial.date);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [conflict, setConflict] = useState<(Conflict & { message: string }) | null>(null);
  const [sure, setSure] = useState(false);
  const [now, setNow] = useState(() => new Date(data.now));
  const uid = useId();
  const formId = `${uid}-form`;
  const headings = useRef<(HTMLHeadingElement | null)[]>([]);
  const moved = useRef(false);

  // The clock moves on while the form is open, so an hour just gone is no longer offered.
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(timer); }, []);

  // The day's bookings follow the chosen date.
  useEffect(() => {
    if (draft.date === loadedDate) return;
    let stale = false;
    praWamRequest<{ bookings: OfficeBooking[] }>(bookingApi.day(draft.date))
      .then(result => { if (!stale) { setBookings(result.data.bookings); setLoadedDate(draft.date); setLoadError(null); } })
      .catch(problem => { if (!stale) setLoadError(errorText(problem)); });
    return () => { stale = true; };
  }, [draft.date, loadedDate, reload]);

  // A new step: its heading takes the focus, so a screen reader hears where it is.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    headings.current[step]?.focus();
  }, [step]);

  function set(patch: Partial<RoomDraft>) {
    setDraft(current => ({ ...current, ...patch }));
    setConflict(null); setError(null);
    const cleared = Object.keys(patch).flatMap(key => key === "start" || key === "end" ? ["start", "end"] : key === "date" ? ["date", "start"] : key === "audience" ? ["audience", "externalNote"] : [key]);
    setFieldErrors(current => Object.fromEntries(Object.entries(current).filter(([key]) => !cleared.includes(key))));
  }

  const startsOn = (date: string) => slotTimes().slice(0, -1).filter(time => new Date(wibInstant(date, time)) > now);
  const starts = running ? [draft.start] : startsOn(draft.date);
  const length = clockMinutes(draft.end) - clockMinutes(draft.start);
  const lengths = durationsFrom(draft.start).filter(item => new Date(wibInstant(draft.date, minutesClock(clockMinutes(draft.start) + item))) > now);
  const span = { startsAt: wibInstant(draft.date, draft.start), endsAt: wibInstant(draft.date, draft.end) };
  const hours = `${clockLabel(draft.start)}–${clockLabel(draft.end)} WIB`;

  // Until another day's bookings arrive, rooms are not marked free or taken from the wrong day.
  const dayKnown = loadedDate === draft.date;
  const others = dayKnown ? bookings.filter(booking => booking.id !== editId) : [];
  const guests = new Set(draft.participants.filter(id => id !== meId));
  const count = headcount(guests.size);
  const largest = largestCapacity(rooms);
  const fitting = rooms.filter(room => !roomKeptFrom(room, departments) && roomFit(room, count, largest).ok);
  const roomy = fitting.filter(room => !isOver(roomFit(room, count, largest)));

  /** Whether a room can take this booking, and the line that says why (or why not). */
  function choiceOf(room: Room): { ok: boolean; pending: boolean; text: string } {
    const kept = roomKeptFrom(room, departments);
    if (kept) return { ok: false, pending: false, text: kept };
    const fit = roomFit(room, count, largest);
    if (!fit.ok) return { ok: false, pending: false, text: fit.text };
    if (!dayKnown) return { ok: false, pending: true, text: "Memuat jadwal…" };
    const status = roomStatus({ bookable: true, span, now, holds: others.filter(booking => booking.roomId === room.id).map(booking => ({ startsAt: booking.startsAt, endsAt: booking.endsAt, mine: booking.mine })) });
    return { ok: status.tone === "free", pending: false, text: status.tone === "free" && fit.over ? `${status.text} · melebihi kapasitas` : status.text };
  }
  const choices = rooms.map(room => ({ room, ...choiceOf(room) }));
  const listed = [...choices.filter(item => item.ok), ...choices.filter(item => !item.ok)];
  const anyFree = choices.some(item => item.ok);
  // A room already picked stays picked only while it still suits.
  const wanted = choices.find(item => item.room.id === draft.roomId);
  const room = wanted?.ok ? wanted.room : undefined;
  const roomId = room?.id ?? "";
  const dropped = wanted && !wanted.ok && !wanted.pending ? `${wanted.room.name} tidak bisa dipakai: ${wanted.text.charAt(0).toLowerCase()}${wanted.text.slice(1)}. Pilih ruangan lain.` : null;
  const overRoom = room && isOver(roomFit(room, count, largest)) ? room : null;
  // When nothing is free at those hours: the nearest free hours in the rooms that suit.
  const freeTimes = running || !dayKnown || anyFree ? [] : fitting.flatMap(item => {
    const option = alternatives({ roomId: item.id, date: draft.date, start: draft.start, end: draft.end }, rooms, others, now, editId).sameRoom[0];
    return option ? [{ room: item, ...option }] : [];
  }).sort((a, b) => Math.abs(clockMinutes(a.start) - clockMinutes(draft.start)) - Math.abs(clockMinutes(b.start) - clockMinutes(draft.start))).slice(0, 3);
  const picked = draft.participants.map(id => people.find(person => person.id === id)).filter((person): person is Person => !!person);

  /** Keeps the length when the start moves, shortened only to end by closing. */
  function hoursFrom(start: string) {
    const options = durationsFrom(start);
    const keep = options.includes(length) ? length : options.filter(item => item <= length).at(-1) ?? options[0] ?? officeRules.stepMinutes;
    return { start, end: minutesClock(clockMinutes(start) + keep) };
  }
  function pickDate(date: string) {
    const open = startsOn(date);
    set({ date, ...(open.includes(draft.start) || !open.length ? {} : hoursFrom(open[0])) });
  }

  /** What stops a step, as field errors; empty when Lanjut may go on. */
  function problemsOf(at: number): Record<string, string> {
    if (at === 0) {
      const found = bookingProblems(draft, running ? new Date(span.startsAt) : new Date(), officePeriod(new Date()));
      if (running && !found.end && new Date(span.endsAt) <= new Date()) found.end = "Jam selesai ini sudah lewat.";
      return found;
    }
    if (at === 1) return {
      ...(draft.title.trim().length < 2 ? { title: "Isi nama kegiatan." } : {}),
      ...(draft.audience === "eksternal" && draft.externalNote.trim().length < 2 ? { externalNote: "Isi nama tamu atau perusahaannya." } : {}),
    };
    if (at === 3) {
      if (!dayKnown) return { roomId: "Tunggu jadwal ruangan selesai dimuat." };
      if (!roomId) return { roomId: dropped ?? (anyFree ? "Pilih ruangan." : "Belum ada ruangan yang bisa dipilih. Ubah waktu atau partisipan.") };
    }
    return {};
  }

  function goTo(to: number) {
    moved.current = true;
    setStep(to);
    setFurthest(current => Math.max(current, to));
  }
  function next() {
    if (step === SUMMARY) { void save(); return; }
    const found = problemsOf(step);
    if (Object.keys(found).length) {
      setFieldErrors(found);
      (document.getElementById(`${uid}-${Object.keys(found)[0]}`) ?? headings.current[step])?.focus();
      return;
    }
    setFieldErrors({});
    let to = step + 1;
    // Back from the summary: return to it, unless a later step no longer holds (the room too small now).
    if (furthest === SUMMARY) {
      to = SUMMARY;
      for (let at = step + 1; at < SUMMARY; at++) if (Object.keys(problemsOf(at)).length) { to = at; break; }
    }
    goTo(to);
  }

  async function save(confirmed = false) {
    setError(null); setConflict(null);
    for (let at = 0; at < SUMMARY; at++) {
      const found = problemsOf(at);
      if (Object.keys(found).length) { setFieldErrors(found); goTo(at); return; }
    }
    if (overRoom && !sure) { setFieldErrors({ overCapacity: "Centang \"Ya, saya yakin\" untuk tetap memakai ruangan ini." }); return; }
    setFieldErrors({});
    setBusy(true);
    try {
      const body = { ...draft, roomId, place: "", confirmed, overCapacity: !!overRoom && sure };
      const result = await praWamRequest(bookingApi.bookings(editId), { method: editId ? "PATCH" : "POST", json: body });
      onSaved({ message: result.message, date: draft.date, title: draft.title.trim(), when: `${dayLabel(draft.date)} · ${hours}`, room: room?.name ?? "" });
    } catch (problem) {
      if (problem instanceof PraWamApiError && problem.conflict) {
        setConflict({ ...problem.conflict, message: problem.message });
        // Someone was faster: read the day again, so the room list is right.
        if (problem.conflict.kind === "room") praWamRequest<{ bookings: OfficeBooking[] }>(bookingApi.day(draft.date)).then(result => setBookings(result.data.bookings)).catch(() => undefined);
      } else if (problem instanceof PraWamApiError && problem.fieldErrors) {
        const found = Object.fromEntries(Object.entries(problem.fieldErrors).map(([key, list]) => [key, list[0]]));
        setFieldErrors(found); setError(problem.message);
        const at = Math.min(...Object.keys(found).map(key => FIELD_STEP[key] ?? SUMMARY));
        if (at < SUMMARY) goTo(at);
      } else setError(errorText(problem));
    } finally { setBusy(false); }
  }

  const roomName = (id: string) => rooms.find(item => item.id === id)?.name ?? "Ruangan";
  const fieldError = (key: string) => fieldErrors[key] ? <p id={`${uid}-${key}-error`} className={styles.error} role="alert">{fieldErrors[key]}</p> : null;
  const field = (key: string) => ({ id: `${uid}-${key}`, "aria-invalid": !!fieldErrors[key], "aria-describedby": fieldErrors[key] ? `${uid}-${key}-error` : undefined });
  const heading = (at: number, text: string) => <h2 id={`${uid}-step-${at}`} ref={element => { headings.current[at] = element; }} tabIndex={-1}>{text}</h2>;
  const stepProps = (at: number) => ({ className: `${styles.card} ${own.formCard} ${css.step}`, "aria-labelledby": `${uid}-step-${at}`, hidden: step !== at });
  const progress = step < SUMMARY ? (step + 1) / SUMMARY : 1;

  const footer = <>
    {step > 0 && <Button type="button" variant="secondary" disabled={busy} onClick={() => goTo(step - 1)}><ArrowLeft size={18} aria-hidden /> Kembali</Button>}
    <Button type="submit" form={formId} disabled={busy}>
      {step === SUMMARY
        ? <><Send size={18} aria-hidden /> {busy ? "Menyimpan…" : editId ? "Simpan perubahan" : "Book ruang"}</>
        : <>Lanjut <ArrowRight size={18} aria-hidden /></>}
    </Button>
  </>;

  return frame(<form id={formId} className={styles.form} onSubmit={event => { event.preventDefault(); next(); }} noValidate>
    <div className={css.progress}>
      <p className={css.count} aria-live="polite">{step < SUMMARY ? `Langkah ${step + 1} dari ${SUMMARY} · ${STEPS[step]}` : "Ringkasan · periksa lalu simpan"}</p>
      <div className={css.bar} role="progressbar" aria-label="Kemajuan booking" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><span style={{ width: `${progress * 100}%` }} /></div>
      <ol className={css.steps} aria-label="Langkah booking">{STEPS.map((name, at) => <li key={name}>
        <button type="button" aria-current={at === step ? "step" : undefined} disabled={busy || at > furthest} onClick={() => goTo(at)}>
          {at < furthest && at !== step ? <Check aria-hidden /> : <span aria-hidden>{at + 1}.</span>} {name}
        </button>
      </li>)}</ol>
    </div>

    {error && <Notice tone="error">{error}</Notice>}

    <section {...stepProps(0)}>
      {heading(0, "Kapan?")}
      {running
        ? <Notice tone="info">Booking ini sudah mulai, jadi tanggal dan jam mulainya tetap. Yang bisa diubah: durasi, kegiatan, partisipan, dan ruangan.</Notice>
        : <div role="group" aria-label="Tanggal"><MonthPicker today={wibDate(now.toISOString())} dates={dates} picked={draft.date} onPick={pickDate} /></div>}
      {fieldError("date")}
      <div className={styles.times}>
        <div>
          <label className={styles.label} htmlFor={`${uid}-start`}>Jam mulai</label>
          <select {...field("start")} className="select" value={draft.start} disabled={running} onChange={event => set(hoursFrom(event.target.value))}>
            {!starts.includes(draft.start) && <option value={draft.start} disabled>{clockLabel(draft.start)}</option>}
            {starts.map(time => <option key={time} value={time}>{clockLabel(time)}</option>)}
          </select>
          {fieldError("start")}
        </div>
        <div>
          <label className={styles.label} htmlFor={`${uid}-end`}>Durasi</label>
          <select {...field("end")} className="select" value={String(length)} onChange={event => set({ end: minutesClock(clockMinutes(draft.start) + Number(event.target.value)) })}>
            {!lengths.includes(length) && <option value={String(length)} disabled>{length > 0 ? durationLabel(length) : "Pilih durasi"}</option>}
            {lengths.map(item => <option key={item} value={String(item)}>{durationLabel(item)}</option>)}
          </select>
          {fieldError("end")}
        </div>
      </div>
      <p className={css.span} role="status"><Clock size={18} aria-hidden />{dayLabel(draft.date)} · {hours}{length > 0 ? ` (${durationLabel(length)})` : ""}</p>
      <p className={styles.hint}>Ruang kantor {clockLabel(officeRules.open)}–{clockLabel(officeRules.close)} WIB, Senin–Jumat, 30 menit sampai 4 jam, sampai {officeRules.daysAhead} hari ke depan.</p>
      <div className={css.dayRooms} aria-label={`Jadwal ruang ${dayLabel(draft.date)}`} role="region">
        <p className={styles.label}>Jadwal ruang · {dayLabel(draft.date)}</p>
        {dayKnown ? <RoomCardList cards={roomCards(rooms, others, draft.date, now)} />
          : <p className={styles.hint} role="status">{loadError ?? "Memuat jadwal ruang…"}</p>}
      </div>
    </section>

    <section {...stepProps(1)}>
      {heading(1, "Kegiatan apa?")}
      <div>
        <label className={styles.label} htmlFor={`${uid}-title`}>Nama kegiatan</label>
        <input {...field("title")} className="input" maxLength={120} autoComplete="off" value={draft.title} placeholder="Misalnya Rapat mingguan tim" onChange={event => set({ title: event.target.value })} />
        {fieldError("title")}
      </div>
      <div className={css.asSwitch} role="group" aria-label="Untuk siapa">
        <span className={styles.label}>Untuk siapa</span>
        <div className={css.where}>
          <button type="button" aria-pressed={draft.audience === "internal"} onClick={() => set({ audience: "internal" })}><Building2 size={18} aria-hidden />{audienceLabels.internal}</button>
          <button type="button" aria-pressed={draft.audience === "eksternal"} onClick={() => set({ audience: "eksternal" })}><Handshake size={18} aria-hidden />{audienceLabels.eksternal}</button>
        </div>
      </div>
      {draft.audience === "eksternal" && <div>
        <label className={styles.label} htmlFor={`${uid}-externalNote`}>Nama tamu atau perusahaan</label>
        <input {...field("externalNote")} className="input" maxLength={200} autoComplete="off" value={draft.externalNote} onChange={event => set({ externalNote: event.target.value })} />
        {fieldError("externalNote")}
      </div>}
      <div>
        <label className={styles.label} htmlFor={`${uid}-description`}>Deskripsi <span className={styles.meta}>(opsional)</span></label>
        <textarea {...field("description")} className="textarea" rows={3} maxLength={500} value={draft.description} onChange={event => set({ description: event.target.value })} />
        {fieldError("description")}
        <p className={styles.hint}><span className={own.counter}>{draft.description.length}/500</span> · Hanya terlihat oleh kamu, partisipan, dan pengelola ruangan.</p>
      </div>
    </section>

    <section {...stepProps(2)}>
      {heading(2, "Siapa yang ikut?")}
      <p className={css.headcount} role="status"><Users size={18} aria-hidden />{guests.size ? `Kamu + ${guests.size} orang = ${peopleLabel(count)}` : "Kamu saja = 1 orang"}</p>
      <p className={styles.hint}>{roomy.length
        ? `${roomy.length} ruangan cocok untuk ${peopleLabel(count)}.`
        : fitting.length ? `Tidak ada ruangan yang muat ${peopleLabel(count)}. ${fitting.map(item => item.name).join(", ")} (terbesar, ${largest} orang) tetap bisa dipakai dengan konfirmasi.`
        : `Belum ada ruangan untuk ${peopleLabel(count)}. Kurangi partisipan.`}</p>
      {picked.length > 0 && <div className={styles.picked} aria-label="Partisipan terpilih">
        {picked.map(person => <span key={person.id} className={`${styles.chip} ${styles.chipSmall} ${styles.pickedChip}`}>
          {person.name}<button type="button" className={styles.chipRemove} aria-label={`Hapus ${person.name}`} onClick={() => set({ participants: draft.participants.filter(id => id !== person.id) })}>×</button>
        </span>)}
      </div>}
      <PeoplePicker people={people.filter(person => person.id !== meId)} groups={groups} picked={draft.participants} onChange={ids => set({ participants: ids })} viewerId={meId} />
      {fieldError("participants")}
    </section>

    <section {...stepProps(3)}>
      {heading(3, "Di ruang mana?")}
      <p className={css.lead}>{peopleLabel(count)} · {dayLabel(draft.date)} {hours}</p>
      {!dayKnown && (loadError
        ? <Notice tone="error">{loadError} <button type="button" className="button button--quiet" onClick={() => setReload(reload + 1)}>Coba lagi</button></Notice>
        : <p className={styles.meta} role="status">Memuat jadwal ruang {dayLabel(draft.date)}…</p>)}
      {dropped && <p className={css.note} role="status">{dropped}</p>}
      {dayKnown && !anyFree && <div className={css.wayOut} role="status">
        <p><strong>{fitting.length ? `Semua ruangan untuk ${peopleLabel(count)} terpakai pada jam ini.` : `Belum ada ruangan untuk ${peopleLabel(count)}.`}</strong></p>
        {freeTimes.length > 0 && <>
          <p>Jam terdekat yang masih kosong:</p>
          <div className={styles.actions}>{freeTimes.map(option => <button key={option.room.id} type="button" className={`${styles.chip} ${styles.chipSmall}`}
            onClick={() => set({ start: option.start, end: option.end, roomId: option.room.id })}>{option.room.name} {clockLabel(option.start)}–{clockLabel(option.end)}</button>)}</div>
        </>}
        <div className={styles.actions}>
          {fitting.length > 0 && <Button type="button" variant="secondary" onClick={() => goTo(0)}>Ubah waktu</Button>}
          <Button type="button" variant="secondary" onClick={() => goTo(2)}>Ubah partisipan</Button>
        </div>
      </div>}
      <div className={css.rooms} role="group" aria-label="Daftar ruangan">
        {listed.map(item => <button key={item.room.id} type="button" className={css.room} aria-pressed={roomId === item.room.id} disabled={!item.ok} onClick={() => set({ roomId: item.room.id })}>
          <span className={styles.tile}><DoorOpen aria-hidden /></span>
          <span className={own.stack}>
            <strong>{item.room.name}</strong>
            <span className={item.ok ? css.ok : css.no}>{item.text}</span>
            <span className={styles.meta}>{[capacityText(item.room), ...(item.room.facilities ?? [])].join(" · ")}</span>
          </span>
        </button>)}
      </div>
      {fieldError("roomId")}
    </section>

    <section {...stepProps(SUMMARY)}>
      {heading(SUMMARY, "Periksa lalu simpan")}
      <dl className={css.summary}>
        <SummaryRow label="Waktu" onEdit={() => goTo(0)}>{dayLabel(draft.date)}<small>{hours}{length > 0 ? ` · ${durationLabel(length)}` : ""}</small></SummaryRow>
        <SummaryRow label="Kegiatan" onEdit={() => goTo(1)}>
          {draft.title.trim() || <span className={css.missing}>Belum diisi</span>}
          <small>{audienceLabels[draft.audience]}{draft.audience === "eksternal" && draft.externalNote.trim() ? ` · ${draft.externalNote.trim()}` : ""}</small>
          {draft.description.trim() && <small>{draft.description.trim()}</small>}
        </SummaryRow>
        <SummaryRow label="Partisipan" onEdit={() => goTo(2)}>{peopleLabel(count)}<small>{picked.length ? `Kamu, ${picked.map(person => person.name).join(", ")}` : "Hanya kamu"}</small></SummaryRow>
        <SummaryRow label="Tempat" onEdit={() => goTo(3)}>{room ? <>{room.name}<small>{capacityText(room)}</small></> : <span className={css.missing}>{dayKnown ? "Belum dipilih" : "Memuat jadwal…"}</span>}</SummaryRow>
      </dl>
      {overRoom && <div className={styles.conflict} role="alert">
        <h3>Melebihi kapasitas ruangan</h3>
        <p>{overRoom.name} muat {overRoom.capacity} orang, yang ikut {peopleLabel(count)}. Tetap memakai ruangan ini?</p>
        <label className={css.sure}><input type="checkbox" checked={sure} onChange={event => { setSure(event.target.checked); setFieldErrors({}); }} /> Ya, saya yakin</label>
        {fieldError("overCapacity")}
      </div>}
      {conflict && <div className={styles.conflict} role="alert">
        <h3>{conflict.kind === "room" ? "Ruangan sudah diambil" : "Partisipan bentrok"}</h3>
        <p>{conflict.message}</p>
        {conflict.kind === "room" && <>
          {!running && (conflict.sameRoom?.length
            ? <div className={styles.actions}>{conflict.sameRoom.map(option => <button key={option.start} type="button" className={`${styles.chip} ${styles.chipSmall}`} onClick={() => set({ start: option.start, end: option.end })}>{roomName(draft.roomId)} {clockLabel(option.start)}–{clockLabel(option.end)}</button>)}</div>
            : <p>Tidak ada jam kosong lain di ruangan ini hari itu.</p>)}
          {(() => {
            const suited = (conflict.otherRooms ?? []).filter(id => fitting.some(item => item.id === id));
            return suited.length ? <div className={styles.actions}>{suited.map(id => <button key={id} type="button" className={`${styles.chip} ${styles.chipSmall}`} onClick={() => set({ roomId: id })}>{roomName(id)}, jam yang sama</button>)}</div> : null;
          })()}
          <p className={styles.hint}>Isian lain tetap tersimpan di form ini.</p>
        </>}
        {conflict.kind === "participants" && <div className={styles.actions}><Button type="button" variant="secondary" disabled={busy} onClick={() => void save(true)}>Tetap simpan</Button></div>}
      </div>}
      <p className={own.info}><Info size={16} aria-hidden />Booking langsung pasti. Bila ruangan keburu dipesan orang lain, isianmu tetap tersimpan dan kami tawarkan jam atau ruangan lain.</p>
    </section>
  </form>, footer);
}

/** One line of the summary: what was chosen, and a way back to that step. */
function SummaryRow({ label, onEdit, children }: { label: string; onEdit: () => void; children: ReactNode }) {
  return <div className={css.summaryRow}>
    <dt>{label}</dt>
    <dd>{children}</dd>
    <button type="button" className="button button--quiet" aria-label={`Ubah ${label.toLowerCase()}`} onClick={onEdit}><Pencil size={16} aria-hidden /> Ubah</button>
  </div>;
}
