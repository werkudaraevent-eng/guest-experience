"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays, Check, Clock, MapPin, UserRound } from "lucide-react";
import { errorText, praWamRequest } from "@/components/pra-wam/api";
import type { Invitation } from "@/lib/hosting/invitation";
import { sayDay, sayTimes, type FoodAnswer, type Rsvp } from "@/lib/hosting/visit";
import { hostingApi, PLACE_GUIDE_PATH } from "@/lib/routes";
import type { Dietary } from "@/lib/types";
import css from "./guest.module.css";

/*
 * A guest's own invitation (/k/<token>, 8 Dec 2026): when, where and who invites, whether they can
 * come, and (on the full invitation) what they cannot eat. Opening the page tells the server once
 * (a link preview never runs this, so "Dibuka" means a person looked); each answer saves at once.
 */

const NEEDS: { key: Dietary; label: string }[] = [
  { key: "vegetarian", label: "Saya vegetarian" },
  { key: "allergy", label: "Saya punya alergi makanan" },
  { key: "other", label: "Kebutuhan makanan lain" },
];

export function GuestInvitation({ token, invitation, message }: { token: string; invitation: Invitation | null; message: string }) {
  const [current, setCurrent] = useState(invitation);
  const opened = useRef(false);
  useEffect(() => {
    if (!invitation || opened.current) return;
    opened.current = true;
    // Best effort: a failed "opened" never changes what the guest sees.
    void praWamRequest(hostingApi.invitation(token), { method: "POST", json: { kind: "open" } }).catch(() => {});
  }, [invitation, token]);

  if (!current) return <main className={css.page}><section className={css.card}><p className={css.eyebrow}>Undangan Werkudara</p><h1 className={css.title}>Undangan belum bisa dibuka</h1><p className={css.lead}>{message}</p></section></main>;

  const company = current.mode === "perusahaan";
  return (
    <main className={css.page}>
      <header className={css.hero}>
        <p className={css.eyebrow}>Undangan dari Werkudara</p>
        <h1 className={css.title}>{current.title}</h1>
        <p className={css.lead}>Halo {company ? "rombongan " : ""}<strong>{current.guest}</strong>{company && current.people ? ` (${current.people} orang)` : ""}, kami menunggu kedatangan Anda.</p>
      </header>
      <section className={css.card} aria-label="Waktu dan tempat">
        <ul className={css.facts}>
          <li><CalendarDays size={18} aria-hidden="true" /><span>{sayDay(current.date)}</span></li>
          <li><Clock size={18} aria-hidden="true" /><span>{sayTimes(current.time, current.endTime)} WIB</span></li>
          <li><MapPin size={18} aria-hidden="true" /><span>{current.place}</span></li>
          <li><UserRound size={18} aria-hidden="true" /><span>Tuan rumah: {current.host}</span></li>
        </ul>
        <a className={css.guide} href={PLACE_GUIDE_PATH}>Lihat cara menuju Werkudara</a>
      </section>
      <Reply token={token} current={current} onChange={setCurrent} />
      {current.minisite === "lengkap" && current.rsvp !== "tidak" && <Food token={token} current={current} onChange={setCurrent} />}
    </main>
  );
}

function Reply({ token, current, onChange }: { token: string; current: Invitation; onChange: (next: Invitation) => void }) {
  const [busy, setBusy] = useState<Rsvp | null>(null);
  const [error, setError] = useState("");
  async function answer(value: Rsvp) {
    if (busy || current.rsvp === value) return;
    setBusy(value); setError("");
    try { onChange((await praWamRequest<Invitation>(hostingApi.invitation(token), { method: "POST", json: { kind: "rsvp", answer: value } })).data); }
    catch (failure) { setError(errorText(failure)); }
    finally { setBusy(null); }
  }
  return (
    <section className={css.card} aria-labelledby="g-hadir">
      <h2 id="g-hadir" className={css.heading}>Bisa hadir?</h2>
      <div className={css.choices} role="group" aria-labelledby="g-hadir">
        <button type="button" className={css.choice} aria-pressed={current.rsvp === "ya"} disabled={busy !== null} onClick={() => answer("ya")}>
          {current.rsvp === "ya" && <Check size={18} aria-hidden="true" />}Saya bisa hadir
        </button>
        <button type="button" className={css.choice} aria-pressed={current.rsvp === "tidak"} disabled={busy !== null} onClick={() => answer("tidak")}>
          {current.rsvp === "tidak" && <Check size={18} aria-hidden="true" />}Tidak bisa hadir
        </button>
      </div>
      {current.rsvp === "ya" && <p className={css.note} role="status">Terima kasih. Sampai bertemu di Werkudara.</p>}
      {current.rsvp === "tidak" && <p className={css.note} role="status">Terima kasih sudah memberi kabar. Semoga bisa bertemu di lain waktu.</p>}
      {error && <p className={css.error} role="alert">{error}</p>}
    </section>
  );
}

function Food({ token, current, onChange }: { token: string; current: Invitation; onChange: (next: Invitation) => void }) {
  const saved = current.food;
  const [needs, setNeeds] = useState<Dietary[]>(saved?.needs ?? []);
  const [allergy, setAllergy] = useState(saved?.allergy ?? "");
  const [other, setOther] = useState(saved?.other ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(!!saved);
  const toggle = (key: Dietary) => { setDone(false); setNeeds(list => list.includes(key) ? list.filter(item => item !== key) : [...list, key]); };

  async function save() {
    if (busy) return;
    if (needs.includes("allergy") && !allergy.trim()) { setError("Tulis alergi apa."); return; }
    if (needs.includes("other") && !other.trim()) { setError("Tulis makanan apa."); return; }
    setBusy(true); setError("");
    const food: FoodAnswer = { needs, ...(needs.includes("allergy") ? { allergy: allergy.trim() } : {}), ...(needs.includes("other") ? { other: other.trim() } : {}) };
    try { onChange((await praWamRequest<Invitation>(hostingApi.invitation(token), { method: "POST", json: { kind: "food", food } })).data); setDone(true); }
    catch (failure) { setError(errorText(failure)); }
    finally { setBusy(false); }
  }
  return (
    <section className={css.card} aria-labelledby="g-makan">
      <h2 id="g-makan" className={css.heading}>Ada kebutuhan makanan?</h2>
      <p className={css.hint}>Supaya hidangan sesuai. Lewati kalau tidak ada.</p>
      <div className={css.needs}>
        {NEEDS.map(item => (
          <label key={item.key} className={css.need}>
            <input type="checkbox" checked={needs.includes(item.key)} onChange={() => toggle(item.key)} />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
      {needs.includes("allergy") && (
        <label className={css.field}><span>Alergi apa?</span>
          <input className={css.input} value={allergy} maxLength={150} onChange={event => { setDone(false); setAllergy(event.target.value); }} placeholder="Contoh: udang, kacang" autoComplete="off" />
        </label>
      )}
      {needs.includes("other") && (
        <label className={css.field}><span>Makanan apa?</span>
          <input className={css.input} value={other} maxLength={150} onChange={event => { setDone(false); setOther(event.target.value); }} placeholder="Contoh: tanpa daging sapi" autoComplete="off" />
        </label>
      )}
      <button type="button" className={css.save} onClick={save} disabled={busy || done}>{busy ? "Menyimpan…" : done ? "Tersimpan" : needs.length ? "Simpan jawaban" : "Tidak ada, simpan"}</button>
      {error && <p className={css.error} role="alert">{error}</p>}
    </section>
  );
}
