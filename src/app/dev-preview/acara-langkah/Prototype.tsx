"use client";

import { useState, type ReactNode } from "react";
import { Camera, Check, ChevronDown, ClipboardList, Link2, Lock, Plus, Send, Trash2, UserCheck } from "lucide-react";
import { Button, Field, Notice } from "@/components/ui";
import { Sheet } from "@/components/admin/shared/Sheet";
import styles from "@/components/admin/admin.module.css";

type Guest = { name: string; preferred: string; position: string; phone: string };
type Data = { title: string; date: string; time: string; place: string; pic: string; guests: Guest[]; relation: string; first: string; purpose: string; meals: string[]; mealPlaces: string[]; mealNote: string; sent: boolean };
type State = "done" | "now" | "todo";

const MEALS = ["Sarapan", "Snack", "Makan siang", "Makan malam awal", "Makan malam", "Kopi"];
const PLACES = ["Vasuki", "Pantry", "Restoran Bale Raos", "Ruang rapat lantai 2"];
const RELATIONS = ["Klien", "Calon klien", "Mitra", "Vendor"];
const STAFF = ["Rina · Business Development", "Dimas · Marketing", "Ayu · Operasional"];
const MAX_GUESTS = 10;
const emptyGuest: Guest = { name: "", preferred: "", position: "", phone: "" };
const blank: Data = { title: "Presentasi & Training Website WG bersama Vortex Buana Edumedia", date: "", time: "", place: "Kantor Werkudara, Yogyakarta", pic: "", guests: [], relation: "", first: "", purpose: "", meals: [], mealPlaces: [], mealNote: "", sent: false };
const filled: Data = { ...blank, date: "2026-12-17", time: "10:00", pic: STAFF[0], guests: [{ name: "Budi Hartono", preferred: "Pak Budi", position: "Direktur, Vortex Buana Edumedia", phone: "0812 3456 7890" }, { name: "Sari Dewi", preferred: "", position: "Manajer Program", phone: "" }], relation: "Klien", first: "Ya", purpose: "Presentasi website dan sesi pelatihan untuk tim mereka.", meals: ["Snack", "Makan siang"], mealPlaces: ["Vasuki"] };
const dateWord = (value: string) => value ? new Date(`${value}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
const chipState: Record<string, string> = { done: "Selesai", now: "Kerjakan", todo: "Belum" };

/** One step of the event: the BEO's own step (details), with its state in the number and a chip. A locked step does not open. */
function Step({ n, title, note, summary, state, open, onToggle, locked, children }: { n: number; title: string; note?: string; summary: string; state: State; open: boolean; onToggle: (open: boolean) => void; locked?: string; children: ReactNode }) {
  if (locked) return <li><div className={styles.beoStep} data-state="locked"><div className={styles.stepLockedRow}>
    <span className={styles.beoStepNo} data-state="locked" aria-hidden="true"><Lock size={14} /></span>
    <span className={styles.beoStepText}><strong>{title}</strong><small>{locked}</small></span>
    <span className={styles.stepChip}>Terkunci</span>
  </div></div></li>;
  return <li><details className={styles.beoStep} data-state={state} open={open} onToggle={event => onToggle(event.currentTarget.open)}>
    <summary>
      <span className={styles.beoStepNo} data-state={state} aria-hidden="true">{state === "done" ? <Check size={15} strokeWidth={3} /> : n}</span>
      <span className={styles.beoStepText}><strong>{title}{note && <em> · {note}</em>}</strong><small>{summary}</small></span>
      <span className={styles.stepChip} data-state={state}>{chipState[state]}</span>
      <ChevronDown size={18} aria-hidden="true" />
    </summary>
    <div className={styles.beoStepBody}>{children}</div>
  </details>
  </li>;
}

/** Toggle chips, as the brief form does: one pick (single) or several. */
function Chips({ label, id, options, value, onChange, single }: { label: string; id: string; options: string[]; value: string[]; onChange: (next: string[]) => void; single?: boolean }) {
  return <div>
    <p className={styles.beoLabel} id={id}>{label}</p>
    <div className={styles.chips} role="group" aria-labelledby={id}>
      {options.map(option => { const on = value.includes(option); return <button key={option} type="button" className={styles.chip} aria-pressed={on} onClick={() => onChange(on ? value.filter(item => item !== option) : single ? [option] : [...value, option])}>{option}</button>; })}
    </div>
  </div>;
}

export function Prototype({ start }: { start: "kosong" | "terisi" }) {
  const [data, setData] = useState<Data>(start === "terisi" ? filled : blank);
  const [open, setOpen] = useState<string>(start === "terisi" ? "kirim" : "dasar");
  const [guest, setGuest] = useState<Guest>(emptyGuest);
  const [sheet, setSheet] = useState(false);
  const set = (patch: Partial<Data>) => setData(current => ({ ...current, ...patch }));
  const bind = (id: string) => ({ open: open === id, onToggle: (next: boolean) => setOpen(current => next ? id : current === id ? "" : current) });

  const basicsDone = !!(data.title.trim() && data.date && data.place.trim() && data.pic);
  const guestsDone = data.guests.length > 0;
  const hospDone = data.meals.length > 0 && data.mealPlaces.length > 0;
  const missing = [!data.title.trim() && "Nama kunjungan", !data.date && "Tanggal", !data.place.trim() && "Tempat", !data.pic && "Yang mengundang (PIC)", !guestsDone && "Minimal 1 tamu"].filter(Boolean) as string[];
  const ready = missing.length === 0;
  const doneCount = [basicsDone, guestsDone, hospDone, data.sent].filter(Boolean).length;
  const current = !basicsDone ? "dasar" : !guestsDone ? "tamu" : !hospDone ? "hosp" : "kirim";
  const stateOf = (id: string, done: boolean): State => done ? "done" : current === id ? "now" : "todo";
  const lockedUntilSent = data.sent ? undefined : "Terbuka setelah undangan dikirim";
  const names = data.guests.map(item => item.preferred || item.name);

  function addGuest() {
    if (!guest.name.trim() || data.guests.length >= MAX_GUESTS) return;
    set({ guests: [...data.guests, { ...guest, name: guest.name.trim() }] });
    setGuest(emptyGuest);
  }
  function send() { set({ sent: true }); setOpen("harih"); }
  const sendLabel = data.sent ? "Sudah dikirim" : `Buat tautan dan kirim ke ${data.guests.length || ""} tamu`.replace("  ", " ");

  return <div className={styles.beo}>
    <ol className={styles.beoSteps} aria-label="Kemajuan">
      {["Kunjungan", "Tamu", "Hospitality", "Kirim"].map((label, index) => <li key={label} aria-current={["dasar", "tamu", "hosp", "kirim"][index] === current && !data.sent ? "step" : undefined}>{index + 1}. {label}</li>)}
    </ol>
    <p className="field-hint">{doneCount} dari 4 langkah selesai{!data.sent && ready ? ". Siap dikirim ke tamu." : ""}</p>

    <ol className={styles.stepList} aria-label="Langkah hosting tamu">
      <Step n={1} title="Kunjungan" state={stateOf("dasar", basicsDone)} summary={basicsDone ? `${dateWord(data.date)} · ${data.place} · ${data.pic.split(" · ")[0]}` : "Nama, waktu, tempat, dan siapa yang mengundang"} {...bind("dasar")}>
        <div className={styles.guestCard}>
          <Field label="Nama kunjungan" name="visit-title"><input id="visit-title" value={data.title} onChange={event => set({ title: event.target.value })} /></Field>
          <div className={styles.beoPair}>
            <Field label="Tanggal" name="visit-date"><input id="visit-date" type="date" value={data.date} onChange={event => set({ date: event.target.value })} /></Field>
            <Field label="Jam datang" name="visit-time"><input id="visit-time" type="time" value={data.time} onChange={event => set({ time: event.target.value })} /></Field>
          </div>
          <Field label="Tempat" name="visit-place"><input id="visit-place" value={data.place} onChange={event => set({ place: event.target.value })} /></Field>
          <Chips label="Yang mengundang (PIC)" id="visit-pic" options={STAFF} value={data.pic ? [data.pic] : []} single onChange={next => set({ pic: next[0] ?? "" })} />
        </div>
      </Step>

      <Step n={2} title="Tamu" state={stateOf("tamu", guestsDone)} summary={guestsDone ? names.join(", ") : `Tambah 1 sampai ${MAX_GUESTS} tamu`} {...bind("tamu")}>
        <div className={styles.guestCard}>
          {guestsDone && <ol className={styles.briefGuests}>{data.guests.map((item, index) => <li key={index} className={styles.briefGuest}>
            <div className={styles.briefGuestHead}>
              <strong>{item.preferred ? `${item.name} (${item.preferred})` : item.name}</strong>
              <button type="button" className={styles.briefRemove} onClick={() => set({ guests: data.guests.filter((_, at) => at !== index) })}><Trash2 size={15} aria-hidden="true" /> Hapus<span className="sr-only"> {item.name}</span></button>
            </div>
            <p className="field-hint">{[item.position, item.phone].filter(Boolean).join(" · ") || "Tanpa jabatan dan nomor WhatsApp"}</p>
          </li>)}</ol>}
          {data.guests.length < MAX_GUESTS && <div className={styles.briefGuest}>
            <div className={styles.briefGuestHead}><strong>{guestsDone ? "Tamu berikutnya" : "Tamu pertama"}</strong></div>
            <div className={styles.beoPair}>
              <Field label="Nama lengkap" name="new-name"><input id="new-name" placeholder="Budi Hartono" value={guest.name} onChange={event => setGuest({ ...guest, name: event.target.value })} onKeyDown={event => { if (event.key === "Enter") addGuest(); }} /></Field>
              <Field label="Dipanggil" name="new-preferred" hint="Dipakai sebagai sapaan di undangan."><input id="new-preferred" placeholder="Pak Budi" value={guest.preferred} onChange={event => setGuest({ ...guest, preferred: event.target.value })} /></Field>
            </div>
            <div className={`${styles.beoPair} ${styles.briefWide}`}>
              <Field label="Jabatan & perusahaan" name="new-position"><input id="new-position" placeholder="Direktur, PT Sinar Abadi" value={guest.position} onChange={event => setGuest({ ...guest, position: event.target.value })} /></Field>
              <Field label="Nomor WhatsApp (opsional)" name="new-phone"><input id="new-phone" inputMode="tel" placeholder="0812 3456 7890" value={guest.phone} onChange={event => setGuest({ ...guest, phone: event.target.value })} /></Field>
            </div>
            <button type="button" className={styles.briefAdd} disabled={!guest.name.trim()} onClick={addGuest}><Plus size={16} aria-hidden="true" /> Tambah tamu</button>
          </div>}
          <Chips label="Hubungan dengan Werkudara" id="visit-relation" options={RELATIONS} value={data.relation ? [data.relation] : []} single onChange={next => set({ relation: next[0] ?? "" })} />
          <Chips label="Kunjungan pertama?" id="visit-first" options={["Ya", "Tidak"]} value={data.first ? [data.first] : []} single onChange={next => set({ first: next[0] ?? "" })} />
        </div>
      </Step>

      <Step n={3} title="Untuk hospitality" note="disarankan" state={stateOf("hosp", hospDone)} summary={hospDone ? `${data.meals.join(", ")} · ${data.mealPlaces.join(", ")}` : "Konsumsi, tempat makan, dan tujuan kunjungan"} {...bind("hosp")}>
        <div className={styles.guestCard}>
          <Chips label="Konsumsi" id="visit-meals" options={MEALS} value={data.meals} onChange={next => set({ meals: next })} />
          <Chips label="Tempat makan" id="visit-places" options={PLACES} value={data.mealPlaces} onChange={next => set({ mealPlaces: next })} />
          <Field label="Makanan atau pantangan khusus" name="visit-note" hint="Tamu juga bisa mengisinya sendiri saat konfirmasi."><input id="visit-note" value={data.mealNote} onChange={event => set({ mealNote: event.target.value })} /></Field>
          <Field label="Tujuan dan agenda" name="visit-purpose"><textarea id="visit-purpose" rows={3} value={data.purpose} onChange={event => set({ purpose: event.target.value })} /></Field>
          <p className="field-hint">Tim hospitality dan GA membaca isian ini sebagai lembar persiapan. Tidak perlu menyalin ulang.</p>
          <div className={styles.stepActions}><Button type="button" variant="secondary" onClick={() => setSheet(true)}><ClipboardList size={16} aria-hidden="true" /> Lihat lembar persiapan</Button></div>
        </div>
      </Step>

      <Step n={4} title="Kirim ke tamu" state={stateOf("kirim", data.sent)} summary={data.sent ? "Tautan pribadi sudah dibuat untuk tiap tamu" : ready ? "Siap. Buat tautan pribadi lalu kirim." : `Kurang: ${missing.join(", ")}`} {...bind("kirim")}>
        <div className={styles.guestCard}>
          <ul className={styles.stepCheck}>
            {([["Nama kunjungan", !!data.title.trim(), "dasar"], ["Tanggal", !!data.date, "dasar"], ["Tempat", !!data.place.trim(), "dasar"], ["Yang mengundang (PIC)", !!data.pic, "dasar"], ["Minimal 1 tamu", guestsDone, "tamu"]] as const).map(([label, ok, to]) => <li key={label} data-ok={ok || undefined}>
              <span aria-hidden="true">{ok ? <Check size={14} strokeWidth={3} /> : ""}</span>{label}{!ok && <button type="button" className={styles.briefAdd} onClick={() => setOpen(to)}>Isi sekarang</button>}
            </li>)}
          </ul>
          {!hospDone && ready && <Notice tone="warning">Tim hospitality dan GA belum tahu konsumsi. Tetap bisa dikirim, isi menyusul.</Notice>}
          <div className={styles.stepActions}><Button type="button" disabled={!ready || data.sent} onClick={send}><Send size={16} aria-hidden="true" /> {sendLabel}</Button></div>
          {data.sent && <ul className={styles.stepLinks}>{data.guests.map((item, index) => <li key={index}><Link2 size={16} aria-hidden="true" /><span>{item.preferred || item.name}</span><Button type="button" variant="secondary">Salin tautan</Button>{item.phone && <Button type="button" variant="secondary">WhatsApp</Button>}</li>)}</ul>}
        </div>
      </Step>

      <Step n={5} title="Hari kunjungan" state="todo" locked={lockedUntilSent} summary="Check-in tamu dan unggah foto" {...bind("harih")}>
        <div className={styles.guestCard}>
          <div className={styles.stepActions}><Button type="button" variant="secondary"><UserCheck size={16} aria-hidden="true" /> Check-in tamu</Button><Button type="button" variant="secondary"><Camera size={16} aria-hidden="true" /> Tautan unggah foto</Button></div>
          <p className="field-hint">Foto yang diunggah bisa langsung tampil di TV kantor kalau saklarnya menyala.</p>
        </div>
      </Step>

      <Step n={6} title="Setelah kunjungan" state="todo" locked={lockedUntilSent} summary="Terima kasih, foto, dan survei dalam satu kiriman" {...bind("setelah")}>
        <div className={styles.guestCard}>
          <div className={styles.stepActions}><Button type="button"><Send size={16} aria-hidden="true" /> Kirim terima kasih dan survei</Button><Button type="button" variant="secondary"><Camera size={16} aria-hidden="true" /> Bagikan galeri ke tamu</Button></div>
        </div>
      </Step>
    </ol>

    {sheet && <Sheet title="Lembar persiapan" onClose={() => setSheet(false)}>
      <dl className={styles.guestCard}>
        <dt className={styles.beoLabel}>Kunjungan</dt><dd>{data.title}</dd>
        <dt className={styles.beoLabel}>Waktu</dt><dd>{data.date ? `${dateWord(data.date)}${data.time ? `, ${data.time}` : ""}` : "Belum diisi"}</dd>
        <dt className={styles.beoLabel}>Tamu</dt><dd>{names.length ? names.join(", ") : "Belum ada"}</dd>
        <dt className={styles.beoLabel}>Yang mengundang</dt><dd>{data.pic || "Belum diisi"}</dd>
        <dt className={styles.beoLabel}>Konsumsi</dt><dd>{data.meals.length ? `${data.meals.join(", ")} di ${data.mealPlaces.join(", ") || "tempat belum dipilih"}` : "Belum diisi"}</dd>
        <dt className={styles.beoLabel}>Tujuan</dt><dd>{data.purpose || "Belum diisi"}</dd>
      </dl>
    </Sheet>}
  </div>;
}
