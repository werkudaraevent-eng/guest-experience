"use client";

import { useId, useState } from "react";
import type { GameAction, GameGtsSession } from "@/lib/main-wam/admin/game-data";
import { NOTE_MAX } from "@/lib/main-wam/gts-clue";
import css from "./game-admin.module.css";

/** <input type=datetime-local> in Jakarta time ↔ ISO. */
const toLocal = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 16) : "");
const fromLocal = (value: string) => (value ? new Date(`${value}:00+07:00`).toISOString() : null);

/** When a game in the train is played: what participants read instead of a clock, and for Guess the Person the time it opens by itself. */
export function GtsPlay({ session, person, fallback, ready, busy, send }: {
  session: GameGtsSession; person: boolean; /** What participants read while this is empty. */ fallback: string; ready: boolean; busy: boolean;
  send: (action: GameAction, done: string) => Promise<boolean>;
}) {
  const [note, setNote] = useState(session.note);
  const [at, setAt] = useState(toLocal(session.autoOpenAt));
  const id = useId();
  if (!ready) return <p className={css.cardSub}>Keterangan dan jam buka otomatis menunggu pembaruan database.</p>;
  const changed = note.trim() !== session.note || at !== toLocal(session.autoOpenAt);
  return (
    <form className={css.formGrid} onSubmit={event => { event.preventDefault(); void send({ action: "gts_session_play", id: session.id, note, autoOpenAt: fromLocal(at) }, `Waktu main ${session.title} disimpan.`); }}>
      <div className={css.field}>
        <label htmlFor={`${id}-note`}>Keterangan untuk peserta {session.title}</label>
        <input id={`${id}-note`} className={css.input} value={note} maxLength={NOTE_MAX} placeholder={fallback} onChange={event => setNote(event.target.value)} />
        <span className={css.subText}>Peserta membaca ini, bukan jam. Kosong: &quot;{fallback}&quot;</span>
      </div>
      {person && <div className={css.field}>
        <label htmlFor={`${id}-at`}>Buka otomatis (WIB, boleh kosong)</label>
        <input id={`${id}-at`} className={css.input} type="datetime-local" value={at} onChange={event => setAt(event.target.value)} />
        <span className={css.subText}>Kosong: panitia yang membuka. Terisi: terbuka saat ada yang membuka aplikasi sesudah jam itu.</span>
      </div>}
      <div className={css.actionRow}><button type="submit" className={css.secondaryBtn} disabled={busy || !changed}>Simpan waktu main</button></div>
    </form>
  );
}
