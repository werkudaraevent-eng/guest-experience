"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Camera, Check, ChevronDown, ClipboardList, Link2, Lock, Plus, Send, UserCheck, UtensilsCrossed } from "lucide-react";
import css from "./steps.module.css";

export type Kind = "kunjungan" | "gala" | "csr" | "kartu" | "eguide";
type Guest = { name: string; preferred: string; position: string; phone: string };
type Data = {
  title: string; date: string; time: string; place: string; pic: string; guests: Guest[];
  relation: string; first: boolean | null; purpose: string; meals: string[]; mealPlaces: string[]; mealNote: string; sent: boolean; links: boolean;
};

const MEALS = ["Sarapan", "Snack", "Makan siang", "Makan malam awal", "Makan malam", "Kopi"];
const PLACES = ["Vasuki", "Pantry", "Restoran Bale Raos", "Ruang rapat lantai 2"];
const RELATIONS = ["Klien", "Calon klien", "Mitra", "Vendor"];
const STAFF = ["Rina · Business Development", "Dimas · Marketing", "Ayu · Operasional"];
const emptyGuest: Guest = { name: "", preferred: "", position: "", phone: "" };

const blank: Data = { title: "Presentasi & Training Website WG bersama Vortex Buana Edumedia", date: "", time: "", place: "Kantor Werkudara, Yogyakarta", pic: "", guests: [], relation: "", first: null, purpose: "", meals: [], mealPlaces: [], mealNote: "", sent: false, links: false };
const filled: Data = { ...blank, date: "2026-12-17", time: "10:00", pic: STAFF[0], guests: [{ name: "Budi Hartono", preferred: "Pak Budi", position: "Direktur, Vortex Buana Edumedia", phone: "0812 3456 7890" }, { name: "Sari Dewi", preferred: "", position: "Manajer Program", phone: "" }], relation: "Klien", first: true, purpose: "Presentasi website dan sesi pelatihan untuk tim mereka.", meals: ["Snack", "Makan siang"], mealPlaces: ["Vasuki"] };

const dateWord = (value: string) => value ? new Date(`${value}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";

/** One step: number or tick, title, one line of state, and a body that opens in place. */
function Step({ n, title, summary, state, open, onToggle, locked, optional, children }: { n: number; title: string; summary: string; state: "done" | "now" | "todo"; open: boolean; onToggle: () => void; locked?: string; optional?: boolean; children: ReactNode }) {
  return <li className={css.step} data-state={locked ? "locked" : state} data-open={open || undefined}>
    <button type="button" className={css.stepHead} aria-expanded={open} disabled={!!locked} onClick={onToggle}>
      <span className={css.mark} aria-hidden="true">{locked ? <Lock size={15} /> : state === "done" ? <Check size={16} strokeWidth={3} /> : n}</span>
      <span className={css.stepText}><strong>{title}{optional && <em> · disarankan</em>}</strong><small>{locked ?? summary}</small></span>
      <span className={css.chip}>{locked ? "Terkunci" : state === "done" ? "Selesai" : state === "now" ? "Kerjakan" : "Belum"}</span>
      {!locked && <ChevronDown size={18} className={css.chev} aria-hidden="true" />}
    </button>
    {open && !locked && <div className={css.stepBody}>{children}</div>}
  </li>;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className={css.field}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

/** A row of toggle chips: one pick (single) or several. */
function Pick({ label, options, value, onChange, single }: { label: string; options: string[]; value: string[]; onChange: (next: string[]) => void; single?: boolean }) {
  return <div className={css.pickWrap}><p className={css.pickLabel}>{label}</p><div className={css.pick} role="group" aria-label={label}>
    {options.map(option => { const on = value.includes(option); return <button key={option} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter(item => item !== option) : single ? [option] : [...value, option])}>{option}</button>; })}
  </div></div>;
}

const kindLabels: [Kind, string][] = [["kunjungan", "Hosting tamu"], ["gala", "Gala, seminar"], ["csr", "Friday Sharing"], ["kartu", "Kartu"], ["eguide", "E-Guide"]];
const outlines: Record<Exclude<Kind, "kunjungan">, string[][]> = {
  gala: [["Dasar acara", "Nama, tanggal, tempat"], ["Isi halaman", "Rundown, dress code, kontak"], ["Tamu dan RSVP", "Daftar, undangan, jawaban"], ["Terbit", "Ceklis siap terbit"], ["Hari acara", "Check-in, unggah foto"], ["Setelah acara", "Galeri, survei"]],
  csr: [["Dasar kegiatan", "Nama, tanggal, tempat"], ["Isi halaman", "Cerita dan tujuan"], ["Donasi", "Yang boleh disumbang, cara bayar"], ["Terbit", "Ceklis siap terbit"], ["Setelah kegiatan", "Kabar serah terima"]],
  kartu: [["Dasar kartu", "Nama dan jenis kartu"], ["Rancang kartu", "Desain, warna, ukuran"], ["Terbit", "Unduh atau bagikan"]],
  eguide: [["Dasar panduan", "Nama dan sampul"], ["Isi halaman", "Bab dan urutan"], ["Terbit", "Ceklis siap terbit"]],
};

export function Prototype({ start, kind, pick = false }: { start: "kosong" | "terisi"; kind: Kind; pick?: boolean }) {
  const [data, setData] = useState<Data>(start === "terisi" ? filled : blank);
  const [open, setOpen] = useState<string | null>(start === "terisi" ? "kirim" : "dasar");
  const [guest, setGuest] = useState<Guest>(emptyGuest);
  const [sheet, setSheet] = useState(false);
  const set = (patch: Partial<Data>) => setData(current => ({ ...current, ...patch }));

  const basicsDone = !!(data.title.trim() && data.date && data.place.trim() && data.pic);
  const guestsDone = data.guests.length > 0;
  const hospDone = data.meals.length > 0 && data.mealPlaces.length > 0;
  const missing = [!data.title.trim() && "Nama kunjungan", !data.date && "Tanggal", !data.place.trim() && "Tempat", !data.pic && "Yang mengundang (PIC)", !guestsDone && "Minimal 1 tamu"].filter(Boolean) as string[];
  const ready = missing.length === 0;
  const doneCount = [basicsDone, guestsDone, hospDone, data.sent].filter(Boolean).length;
  const first = !basicsDone ? "dasar" : !guestsDone ? "tamu" : !hospDone ? "hosp" : "kirim";
  const toggle = (id: string) => setOpen(current => current === id ? null : id);
  const stateOf = (id: string, done: boolean): "done" | "now" | "todo" => done ? "done" : first === id ? "now" : "todo";
  const lockedUntilSent = data.sent ? undefined : "Terbuka setelah undangan dikirim";

  function addGuest() {
    if (!guest.name.trim() || data.guests.length >= 10) return;
    set({ guests: [...data.guests, { ...guest, name: guest.name.trim() }] });
    setGuest(emptyGuest);
  }
  function send() { set({ sent: true, links: true }); setOpen("harih"); }

  const tabs = !pick ? null : <nav className={css.kinds} aria-label="Jenis acara (contoh)">{kindLabels.map(([key, label]) => <Link key={key} href={`?pilih=1&jenis=${key}${start === "terisi" ? "&awal=terisi" : ""}`} aria-current={key === kind ? "page" : undefined}>{label}</Link>)}</nav>;

  if (kind !== "kunjungan") return <div className={css.page}>
    {tabs}
    <header className={css.head}><div><p className={css.eyebrow}>Acara baru · contoh kerangka</p><h1>{kindLabels.find(([key]) => key === kind)?.[1]}</h1><p className={css.meta}>Prototipe ini baru merinci Hosting tamu. Jenis lain hanya menunjukkan langkahnya mengikuti jenis acara.</p></div></header>
    <ol className={css.steps} aria-label="Langkah acara">{outlines[kind].map(([title, text], index) => <li key={title} className={css.step} data-state={index === 0 ? "now" : "todo"}><div className={css.stepHead}><span className={css.mark} aria-hidden="true">{index + 1}</span><span className={css.stepText}><strong>{title}</strong><small>{text}</small></span></div></li>)}</ol>
  </div>;

  return <div className={css.page}>
    {tabs}
    <header className={css.head}>
      <div>
        <p className={css.eyebrow}>Hosting tamu</p>
        <h1>{data.title.trim() || "Kunjungan tanpa nama"}</h1>
        <p className={css.meta}><span className={css.pill} data-tone={data.sent ? "ok" : "draft"}>{data.sent ? "Undangan terkirim" : "Draf"}</span>{data.date ? `${dateWord(data.date)}${data.time ? `, ${data.time}` : ""}` : "Tanggal belum diisi"}{data.guests.length ? ` · ${data.guests.length} tamu` : ""}</p>
      </div>
      <button type="button" className={css.primary} disabled={!ready || data.sent} onClick={send}><Send size={16} aria-hidden="true" /> {data.sent ? "Sudah dikirim" : "Kirim ke tamu"}</button>
    </header>

    <div className={css.progress} role="img" aria-label={`${doneCount} dari 4 langkah selesai`}>
      <div className={css.bar}><i style={{ width: `${doneCount * 25}%` }} /></div>
      <span>{doneCount} dari 4 langkah selesai{!data.sent && ready ? ". Siap dikirim." : ""}</span>
    </div>

    <div className={css.layout}>
      <ol className={css.steps} aria-label="Langkah hosting tamu">
        <Step n={1} title="Kunjungan" state={stateOf("dasar", basicsDone)} open={open === "dasar"} onToggle={() => toggle("dasar")} summary={basicsDone ? `${dateWord(data.date)} · ${data.place} · ${data.pic.split(" · ")[0]}` : "Nama, waktu, tempat, dan siapa yang mengundang"}>
          <Field label="Nama kunjungan"><input value={data.title} onChange={event => set({ title: event.target.value })} /></Field>
          <div className={css.two}>
            <Field label="Tanggal"><input type="date" value={data.date} onChange={event => set({ date: event.target.value })} /></Field>
            <Field label="Jam datang"><input type="time" value={data.time} onChange={event => set({ time: event.target.value })} /></Field>
          </div>
          <Field label="Tempat"><input value={data.place} onChange={event => set({ place: event.target.value })} /></Field>
          <Pick label="Yang mengundang (PIC)" options={STAFF} value={data.pic ? [data.pic] : []} single onChange={next => set({ pic: next[0] ?? "" })} />
        </Step>

        <Step n={2} title="Tamu" state={stateOf("tamu", guestsDone)} open={open === "tamu"} onToggle={() => toggle("tamu")} summary={guestsDone ? data.guests.map(item => item.preferred || item.name).join(", ") : "Tambah 1 sampai 10 tamu"}>
          {guestsDone && <ul className={css.guests}>{data.guests.map((item, index) => <li key={index}><span aria-hidden="true">{item.name.slice(0, 1)}</span><div><strong>{item.preferred ? `${item.name} (${item.preferred})` : item.name}</strong><small>{[item.position, item.phone].filter(Boolean).join(" · ") || "Tanpa jabatan dan nomor"}</small></div><button type="button" className={css.link} onClick={() => set({ guests: data.guests.filter((_, at) => at !== index) })}>Hapus</button></li>)}</ul>}
          {data.guests.length < 10 && <div className={css.addGrid}>
            <Field label="Nama lengkap"><input value={guest.name} placeholder="Budi Hartono" onChange={event => setGuest({ ...guest, name: event.target.value })} onKeyDown={event => { if (event.key === "Enter") addGuest(); }} /></Field>
            <Field label="Dipanggil" hint="Dipakai sebagai sapaan."><input value={guest.preferred} placeholder="Pak Budi" onChange={event => setGuest({ ...guest, preferred: event.target.value })} /></Field>
            <Field label="Jabatan dan perusahaan"><input value={guest.position} placeholder="Direktur, PT Sinar Abadi" onChange={event => setGuest({ ...guest, position: event.target.value })} /></Field>
            <Field label="WhatsApp (boleh kosong)"><input inputMode="tel" value={guest.phone} onChange={event => setGuest({ ...guest, phone: event.target.value })} /></Field>
            <button type="button" className={css.primary} disabled={!guest.name.trim()} onClick={addGuest}><Plus size={16} aria-hidden="true" /> Tambah tamu</button>
          </div>}
          <Pick label="Hubungan dengan Werkudara" options={RELATIONS} value={data.relation ? [data.relation] : []} single onChange={next => set({ relation: next[0] ?? "" })} />
          <Pick label="Kunjungan pertama?" options={["Ya", "Tidak"]} value={data.first === null ? [] : [data.first ? "Ya" : "Tidak"]} single onChange={next => set({ first: next[0] ? next[0] === "Ya" : null })} />
        </Step>

        <Step n={3} title="Untuk hospitality" optional state={stateOf("hosp", hospDone)} open={open === "hosp"} onToggle={() => toggle("hosp")} summary={hospDone ? `${data.meals.join(", ")} · ${data.mealPlaces.join(", ")}` : "Konsumsi, tempat makan, dan tujuan kunjungan"}>
          <Pick label="Konsumsi" options={MEALS} value={data.meals} onChange={next => set({ meals: next })} />
          <Pick label="Tempat makan" options={PLACES} value={data.mealPlaces} onChange={next => set({ mealPlaces: next })} />
          <Field label="Makanan atau pantangan khusus" hint="Tamu juga bisa mengisinya sendiri saat konfirmasi."><input value={data.mealNote} onChange={event => set({ mealNote: event.target.value })} /></Field>
          <Field label="Tujuan dan agenda"><textarea rows={3} value={data.purpose} onChange={event => set({ purpose: event.target.value })} /></Field>
          <p className={css.note}>Tim hospitality dan GA membaca isian ini sebagai <button type="button" className={css.link} onClick={() => setSheet(true)}>lembar persiapan</button>. Tidak perlu menyalin ulang.</p>
        </Step>

        <Step n={4} title="Kirim ke tamu" state={stateOf("kirim", data.sent)} open={open === "kirim"} onToggle={() => toggle("kirim")} summary={data.sent ? "Tautan pribadi sudah dibuat untuk tiap tamu" : ready ? "Siap. Buat tautan pribadi lalu kirim." : `Kurang: ${missing.join(", ")}`}>
          <ul className={css.check}>{([["Nama kunjungan", !!data.title.trim(), "dasar"], ["Tanggal", !!data.date, "dasar"], ["Tempat", !!data.place.trim(), "dasar"], ["Yang mengundang (PIC)", !!data.pic, "dasar"], ["Minimal 1 tamu", guestsDone, "tamu"]] as const).map(([label, ok, to]) => <li key={label} data-ok={ok || undefined}><span aria-hidden="true">{ok ? <Check size={14} strokeWidth={3} /> : ""}</span>{label}{!ok && <button type="button" className={css.link} onClick={() => setOpen(to)}>Isi sekarang</button>}</li>)}
            <li data-ok={hospDone || undefined} data-soft><span aria-hidden="true">{hospDone ? <Check size={14} strokeWidth={3} /> : ""}</span>Info hospitality (boleh menyusul)</li></ul>
          {!hospDone && ready && <p className={css.warn}>Tim hospitality dan GA belum tahu konsumsi. Tetap bisa dikirim, isi menyusul.</p>}
          <button type="button" className={css.primary} disabled={!ready || data.sent} onClick={send}><Send size={16} aria-hidden="true" /> {data.sent ? "Sudah dikirim" : `Buat tautan dan kirim ke ${data.guests.length || ""} tamu`.replace("  ", " ")}</button>
          {data.sent && <ul className={css.links}>{data.guests.map((item, index) => <li key={index}><Link2 size={16} aria-hidden="true" /><span>{item.preferred || item.name}</span><button type="button" className={css.ghost}>Salin tautan</button>{item.phone && <button type="button" className={css.ghost}>WhatsApp</button>}</li>)}</ul>}
        </Step>

        <Step n={5} title="Hari kunjungan" state="todo" open={open === "harih"} onToggle={() => toggle("harih")} locked={lockedUntilSent} summary="Check-in tamu dan unggah foto">
          <div className={css.row}><button type="button" className={css.ghost}><UserCheck size={16} aria-hidden="true" /> Check-in tamu</button><button type="button" className={css.ghost}><Camera size={16} aria-hidden="true" /> Tautan unggah foto</button></div>
          <p className={css.note}>Foto yang diunggah bisa langsung tampil di TV kantor kalau saklarnya menyala.</p>
        </Step>

        <Step n={6} title="Setelah kunjungan" state="todo" open={open === "setelah"} onToggle={() => toggle("setelah")} locked={lockedUntilSent} summary="Terima kasih, foto, dan survei dalam satu kiriman">
          <div className={css.row}><button type="button" className={css.primary}><Send size={16} aria-hidden="true" /> Kirim terima kasih dan survei</button><button type="button" className={css.ghost}><Camera size={16} aria-hidden="true" /> Bagikan galeri ke tamu</button></div>
        </Step>
      </ol>

      <aside className={css.side} aria-label="Ringkasan untuk tim">
        <h2>Untuk tim lain</h2>
        <button type="button" className={css.extra} onClick={() => setSheet(true)}><ClipboardList size={18} aria-hidden="true" /><span><strong>Lembar persiapan</strong><small>Dibuat otomatis dari isian di kiri, untuk hospitality dan GA.</small></span></button>
        <div className={css.extra} data-static><UtensilsCrossed size={18} aria-hidden="true" /><span><strong>{hospDone ? "Konsumsi sudah diisi" : "Konsumsi belum diisi"}</strong><small>{hospDone ? `${data.meals.length} waktu makan, ${data.mealPlaces.length} tempat` : "Langkah 3 membantu tim menyiapkan."}</small></span></div>
        <p className={css.note}>BEO, layar TV, dan pengaturan teknis lain ada di mode admin.</p>
      </aside>
    </div>

    {sheet && <div className={css.sheetBack} onClick={() => setSheet(false)}><div className={css.sheet} role="dialog" aria-modal="true" aria-label="Lembar persiapan" onClick={event => event.stopPropagation()}>
      <h2>Lembar persiapan</h2>
      <dl>
        <dt>Kunjungan</dt><dd>{data.title}</dd>
        <dt>Waktu</dt><dd>{data.date ? `${dateWord(data.date)}${data.time ? `, ${data.time}` : ""}` : "Belum diisi"}</dd>
        <dt>Tamu</dt><dd>{data.guests.length ? data.guests.map(item => item.preferred || item.name).join(", ") : "Belum ada"}</dd>
        <dt>Yang mengundang</dt><dd>{data.pic || "Belum diisi"}</dd>
        <dt>Konsumsi</dt><dd>{data.meals.length ? `${data.meals.join(", ")} di ${data.mealPlaces.join(", ") || "tempat belum dipilih"}` : "Belum diisi"}</dd>
        <dt>Tujuan</dt><dd>{data.purpose || "Belum diisi"}</dd>
      </dl>
      <button type="button" className={css.ghost} onClick={() => setSheet(false)}>Tutup</button>
    </div></div>}
  </div>;
}
