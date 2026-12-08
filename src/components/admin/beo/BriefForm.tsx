"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, History, Mail, Plus, Save, Trash2 } from "lucide-react";
import { Button, Field, Notice } from "@/components/ui";
import {
  briefMealLabels, briefMeals, briefRelationLabels, briefRelations, emptyGuest, invitationName,
  MAX_BRIEF_GUESTS, MAX_MEAL_PLACES, namedGuests, withGuestCount, type BriefGuest, type BriefState, type HostingBrief,
} from "@/lib/hosting-brief";
import { parseContactPhone } from "@/lib/contact-phone";
import { formatDate } from "@/lib/format";
import type { EventRecord } from "@/lib/types";
import type { PastVisit } from "@/lib/server/beo";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { adminApi, adminEventPath } from "@/lib/routes";
import styles from "@/components/admin/admin.module.css";

type Invitation = { id: string; name: string; phone: string | null };
const QUICK_COUNTS = [1, 2, 3, 4, 5];
const phoneOf = (guest: BriefGuest) => parseContactPhone(guest.phone)?.international ?? "";

/** Personal invitations for the guests named in a brief, skipping those already on the list (same number or name). Says what happened. */
export async function inviteGuests(eventId: string, brief: HostingBrief): Promise<string> {
  const named = namedGuests(brief);
  const list = await adminRequest<{ invitations: Invitation[] }>(adminApi(eventId, "invitations"));
  const have = list.data?.invitations ?? [];
  const names = new Set(have.map(item => item.name.trim().toLowerCase()));
  const phones = new Set(have.map(item => item.phone).filter(Boolean));
  const fresh = named.filter(guest => {
    const phone = phoneOf(guest);
    return !(phone && phones.has(phone)) && !names.has(invitationName(guest).toLowerCase());
  });
  if (!fresh.length) return "Semua tamu di brief sudah ada di Daftar tamu.";
  await adminRequest(adminApi(eventId, "invitations"), {
    method: "POST", body: JSON.stringify({ rows: fresh.map(guest => ({ name: invitationName(guest), phone: phoneOf(guest) || null, party_size_max: 1 })) }),
  });
  return `${fresh.length} undangan pribadi dibuat${fresh.length < named.length ? `; ${named.length - fresh.length} tamu sudah punya` : ""}.`;
}

/**
 * The hosting brief: written by whoever invited the guests, read by hospitality and GA.
 * Since 3 Dec 2026: every guest of the party (1 to 10) with name, how to address them, position
 * and WhatsApp; meals through dinner, where they eat and what they like. An earlier visit of a
 * number is offered back, and the guests become personal invitations in one tap.
 */
export type BriefPart = "all" | "dasar" | "tamu" | "hosp";

/**
 * `part` shows one piece of the form inside a step card of the Ringkasan: "dasar" the one who invites,
 * "tamu" the guests, "hosp" the relation and what hospitality needs. Then the card owns the save button
 * (one brief version for every card), and `disabled` is its busy state.
 */
export function BriefForm({ event, initial, brief, onChange, places = [], part = "all", disabled = false, onSaved }: { event: EventRecord; places?: string[]; initial: BriefState; brief: HostingBrief; onChange: (brief: HostingBrief) => void; part?: BriefPart; disabled?: boolean; onSaved?: (state: BriefState) => void }) {
  const [version, setVersion] = useState(initial.version);
  const [saved, setSaved] = useState(initial.brief);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [past, setPast] = useState<Record<string, PastVisit>>({});
  const [inviteNote, setInviteNote] = useState("");
  const [savedOnce, setSavedOnce] = useState(false);
  const [newPlace, setNewPlace] = useState("");
  const [seenVersion, setSeenVersion] = useState(initial.version);
  if (initial.version !== seenVersion) { setSeenVersion(initial.version); setVersion(initial.version); setSaved(initial.brief); }
  const off = !initial.migrated || busy || disabled;
  const shows = (wanted: Exclude<BriefPart, "all">) => part === "all" || part === wanted;
  const dirty = JSON.stringify(saved) !== JSON.stringify(brief);
  const set = <K extends keyof HostingBrief>(key: K, value: HostingBrief[K]) => { onChange({ ...brief, [key]: value }); setMessage(""); };
  const setGuest = (index: number, patch: Partial<BriefGuest>) => set("guests", brief.guests.map((guest, at) => at === index ? { ...guest, ...patch } : guest));
  const input = (key: "host_name" | "host_role" | "relation_other" | "meal_notes" | "food_likes", label: string, placeholder = "", max = 150) =>
    <Field label={label} name={`brief-${key}`}><input id={`brief-${key}`} maxLength={max} placeholder={placeholder} value={brief[key]} disabled={off} onChange={e => set(key, e.target.value)} /></Field>;
  const area = (key: "history" | "purpose" | "outcome" | "interests" | "comfort", label: string, placeholder = "") =>
    <Field label={label} name={`brief-${key}`}><textarea id={`brief-${key}`} rows={2} maxLength={1000} placeholder={placeholder} value={brief[key]} disabled={off} onChange={e => set(key, e.target.value)} /></Field>;
  const named = namedGuests(brief);
  // The picked places first-class: the list's places, then any written in (a restaurant) so they can be unpicked.
  const placeChoices = [...places, ...brief.meal_places.filter(place => !places.some(item => item.toLowerCase() === place.toLowerCase()))];
  const picked = (place: string) => brief.meal_places.some(item => item.toLowerCase() === place.toLowerCase());
  const togglePlace = (place: string) => set("meal_places", picked(place) ? brief.meal_places.filter(item => item.toLowerCase() !== place.toLowerCase()) : [...brief.meal_places, place].slice(0, MAX_MEAL_PLACES));
  function addPlace() {
    const place = newPlace.trim().slice(0, 150);
    if (!place) return;
    if (!picked(place)) set("meal_places", [...brief.meal_places, place].slice(0, MAX_MEAL_PLACES));
    setNewPlace("");
  }

  /** Looks up earlier visits of the numbers typed so far; quiet when nothing is found or it fails. */
  async function lookUp() {
    const phones = [...new Set(brief.guests.map(phoneOf).filter(Boolean))].filter(phone => !(phone in past));
    if (!phones.length || !initial.migrated) return;
    try {
      const result = await adminRequest<PastVisit[]>(adminApi(event.id, "beo/brief"), { method: "POST", body: JSON.stringify({ phones }) });
      if (result.data?.length) setPast(current => ({ ...current, ...Object.fromEntries(result.data!.map(visit => [visit.phone, visit])) }));
    } catch { /* A lookup is a convenience: the brief is still filled by hand. */ }
  }

  function applyEarlier(index: number, visit: PastVisit) {
    const guests = brief.guests.map((guest, at) => at === index ? { ...guest, ...visit.guest } : guest);
    const fill = (mine: string, theirs: string) => mine.trim() ? mine : theirs;
    onChange({
      ...brief, guests, first_visit: false, relation: brief.relation || visit.relation,
      history: fill(brief.history, visit.history), food_likes: fill(brief.food_likes, visit.food_likes),
      interests: fill(brief.interests, visit.interests), comfort: fill(brief.comfort, visit.comfort),
    });
    setPast(current => { const next = { ...current }; delete next[visit.phone]; return next; });
    setMessage("");
  }

  async function save() {
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await adminRequest<BriefState>(adminApi(event.id, "beo/brief"), { method: "PUT", body: JSON.stringify({ brief, version }) });
      if (result.data) { setVersion(result.data.version); setSaved(result.data.brief); onChange(result.data.brief); onSaved?.(result.data); }
      setMessage(result.message); setSavedOnce(true);
    } catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  async function invite() {
    setBusy(true); setError(""); setInviteNote("");
    try { setInviteNote(await inviteGuests(event.id, brief)); }
    catch (cause) { setError(errorMessage(cause)); }
    finally { setBusy(false); }
  }

  const pic = <div className={styles.beoPair}>{input("host_name", "Diundang oleh (PIC)", "Nama tim Werkudara")}{input("host_role", "Divisi PIC", "Misalnya Business Development")}</div>;
  const Root = part === "all" ? "section" : "div";

  return <Root className={part === "all" ? styles.guestCard : undefined} aria-label={part === "all" ? "Brief tamu" : undefined}>
    {part === "all" && <div>
      <p className="field-hint">Diisi oleh yang mengundang, dibaca hospitality dan GA. Makanan khusus dan kebutuhan akses tiap tamu diambil otomatis dari konfirmasi.</p>
    </div>}
    {!initial.migrated && <Notice tone="warning">Brief tamu menunggu migrasi <code>202610270001_hosting_brief.sql</code>.</Notice>}

    {part === "dasar" && pic}

    {shows("tamu") && <fieldset className={styles.beoFieldset}>
      <legend>Tamu</legend>
      <div>
        <p className={styles.beoLabel} id="brief-count">Jumlah tamu</p>
        <div className={styles.chips} role="group" aria-labelledby="brief-count">
          {QUICK_COUNTS.map(count => <button key={count} type="button" className={styles.chip} aria-pressed={brief.guests.length === count} disabled={off} onClick={() => onChange(withGuestCount(brief, count))}>{count}</button>)}
        </div>
        {brief.guests.length > 5 && <p className="field-hint">{brief.guests.length} tamu.</p>}
      </div>
      <ol className={styles.briefGuests}>
        {brief.guests.map((guest, index) => {
          const typed = guest.phone.trim();
          const phone = phoneOf(guest);
          const visit = phone ? past[phone] : undefined;
          const id = `brief-guest-${index}`;
          return <li key={index} className={styles.briefGuest} aria-labelledby={`${id}-title`}>
            <div className={styles.briefGuestHead}>
              <strong id={`${id}-title`}>Tamu {index + 1}{index === 0 && brief.guests.length > 1 ? " (utama)" : ""}</strong>
              {brief.guests.length > 1 && <button type="button" className={styles.briefRemove} disabled={off} onClick={() => set("guests", brief.guests.filter((_, at) => at !== index))}>
                <Trash2 size={15} aria-hidden="true" /> Hapus<span className="sr-only"> tamu {index + 1}</span>
              </button>}
            </div>
            <div className={styles.beoPair}>
              <Field label="Nama lengkap" name={`${id}-name`}><input id={`${id}-name`} maxLength={150} placeholder="Budi Hartono" value={guest.name} disabled={off} onChange={e => setGuest(index, { name: e.target.value })} /></Field>
              <Field label="Dipanggil" name={`${id}-preferred`} hint="Dipakai sebagai sapaan di undangan."><input id={`${id}-preferred`} maxLength={100} placeholder="Pak Budi" value={guest.preferred} disabled={off} onChange={e => setGuest(index, { preferred: e.target.value })} /></Field>
            </div>
            <div className={`${styles.beoPair} ${styles.briefWide}`}>
              <Field label="Jabatan & perusahaan" name={`${id}-position`}><input id={`${id}-position`} maxLength={250} placeholder="Direktur, PT Sinar Abadi" value={guest.position} disabled={off} onChange={e => setGuest(index, { position: e.target.value })} /></Field>
              <Field label="Nomor WhatsApp (opsional)" name={`${id}-phone`} error={typed && !phone ? "Gunakan nomor HP Indonesia, misalnya 0812 3456 7890." : undefined}>
                <input id={`${id}-phone`} inputMode="tel" autoComplete="off" maxLength={30} placeholder="0812 3456 7890" value={guest.phone} disabled={off}
                  onChange={e => setGuest(index, { phone: e.target.value })} onBlur={() => void lookUp()} />
              </Field>
            </div>
            {visit && <div className={styles.briefPast} role="status">
              <History size={16} aria-hidden="true" />
              <p>Pernah berkunjung: <strong>{visit.title}</strong>{visit.starts_at ? `, ${formatDate(visit.starts_at, event.timezone)}` : ""}.</p>
              <button type="button" disabled={off} onClick={() => applyEarlier(index, visit)}>Pakai data lama</button>
            </div>}
          </li>;
        })}
      </ol>
      {brief.guests.length < MAX_BRIEF_GUESTS && <button type="button" className={styles.briefAdd} disabled={off} onClick={() => set("guests", [...brief.guests, emptyGuest()])}>
        <Plus size={16} aria-hidden="true" /> Tambah tamu
      </button>}
      {part === "all" && pic}
    </fieldset>}

    {shows("hosp") && <fieldset className={styles.beoFieldset}>
      <legend>Hubungan &amp; tujuan</legend>
      <div>
        <p className={styles.beoLabel} id="brief-relation">Hubungan dengan Werkudara</p>
        <div className={styles.chips} role="group" aria-labelledby="brief-relation">
          {briefRelations.map(key => <button key={key} type="button" className={styles.chip} aria-pressed={brief.relation === key} disabled={off} onClick={() => set("relation", brief.relation === key ? "" : key)}>{briefRelationLabels[key]}</button>)}
        </div>
      </div>
      {brief.relation === "other" && input("relation_other", "Hubungan lainnya")}
      <div>
        <p className={styles.beoLabel} id="brief-first">Kunjungan pertama?</p>
        <div className={styles.chips} role="group" aria-labelledby="brief-first">
          {([[true, "Ya"], [false, "Tidak"]] as const).map(([value, label]) => <button key={label} type="button" className={styles.chip} aria-pressed={brief.first_visit === value} disabled={off} onClick={() => set("first_visit", brief.first_visit === value ? null : value)}>{label}</button>)}
        </div>
      </div>
      {area("history", "Riwayat kerja sama", "Misalnya event tahunan 2025, presentasi bulan lalu")}
      {area("purpose", "Tujuan & agenda")}
      {area("outcome", "Hasil yang diharapkan")}
    </fieldset>}

    {shows("hosp") && <fieldset className={styles.beoFieldset}>
      <legend>Untuk hospitality</legend>
      <div>
        <p className={styles.beoLabel} id="brief-meals">Konsumsi</p>
        <div className={styles.chips} role="group" aria-labelledby="brief-meals">
          {briefMeals.map(key => { const on = brief.meals.includes(key); return <button key={key} type="button" className={styles.chip} aria-pressed={on} disabled={off} onClick={() => set("meals", on ? brief.meals.filter(meal => meal !== key) : briefMeals.filter(meal => meal === key || brief.meals.includes(meal)))}>{briefMealLabels[key]}</button>; })}
        </div>
      </div>
      <div>
        <p className={styles.beoLabel} id="brief-place">Lokasi makan</p>
        <p className="field-hint">Dari denah kantor dan ruang WAM. Bisa pilih lebih dari satu, misalnya makan siang di Vasuki dan makan malam di luar.</p>
        <div className={styles.chips} role="group" aria-labelledby="brief-place">
          {placeChoices.map(place => <button key={place} type="button" className={styles.chip} aria-pressed={picked(place)} disabled={off || (!picked(place) && brief.meal_places.length >= MAX_MEAL_PLACES)} onClick={() => togglePlace(place)}>{place}</button>)}
        </div>
      </div>
      <div className={styles.briefAddPlace}>
        <Field label="Tambah tempat lain" name="brief-new-place">
          <input id="brief-new-place" maxLength={150} value={newPlace} disabled={off || brief.meal_places.length >= MAX_MEAL_PLACES} placeholder="Misalnya restoran di luar"
            onChange={e => setNewPlace(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addPlace(); } }} />
        </Field>
        <Button type="button" variant="secondary" disabled={off || !newPlace.trim() || brief.meal_places.length >= MAX_MEAL_PLACES} onClick={addPlace}><Plus size={16} aria-hidden="true" /> Tambah</Button>
      </div>
      {input("meal_notes", "Catatan konsumsi (opsional)", "Rapat sampai malam", 500)}
      {input("food_likes", "Makanan kesukaan (opsional)", "Kerupuk udang, kopi tanpa gula", 500)}
      {area("interests", "Minat & topik obrolan", "Misalnya suka kopi lokal, tertarik budaya Jawa")}
      {area("comfort", "Kebutuhan kenyamanan", "Misalnya tempat salat, ruang menyusui")}
    </fieldset>}

    {error && <Notice tone="error" role="alert">{error}</Notice>}
    {part === "all" && message && <p role="status" className={styles.guestMessage}>{message}</p>}
    {part === "all" && <div className={styles.qrActions}>
      <Button type="button" disabled={off || !dirty} onClick={() => void save()}><Save size={16} aria-hidden="true" /> Simpan brief</Button>
      {dirty && <span className="field-hint">Ada perubahan yang belum disimpan.</span>}
    </div>}

    {part === "all" && initial.migrated && !dirty && (savedOnce || version > 0) && <div className={styles.briefNext}>
      <p className={styles.beoLabel}>Langkah berikutnya</p>
      {named.length > 0 && <div className={styles.briefNextRow}>
        <Button type="button" variant="secondary" disabled={busy} onClick={() => void invite()}><Mail size={16} aria-hidden="true" /> Buat undangan untuk {named.length} tamu</Button>
        {inviteNote && <p role="status" className="field-hint">{inviteNote} <Link href={adminEventPath(event, "invitations")}>Buka Daftar tamu</Link></p>}
      </div>}
      <Link className={styles.briefNextLink} href={adminEventPath(event)}>Lanjut: isi halaman kunjungan <ArrowRight size={16} aria-hidden="true" /></Link>
    </div>}
  </Root>;
}
