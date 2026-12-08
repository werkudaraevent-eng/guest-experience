"use client";

import { useState, type ReactNode } from "react";
import { Camera, Check, ChevronDown, ClipboardList, Lock, Plus, Rocket, Send, Tv, Users } from "lucide-react";
import css from "./steps.module.css";

type Guest = { name: string; phone: string };
type Data = { title: string; date: string; place: string; guests: Guest[]; published: boolean };
type StepId = "dasar" | "tampilan" | "tamu" | "terbit" | "harih" | "setelah";

const seeded: Data = { title: "Gala Dinner Akhir Tahun PT Sinar Abadi", date: "2026-12-19", place: "", guests: [], published: false };
const filled: Data = { ...seeded, place: "Kantor Werkudara, Yogyakarta", guests: [{ name: "Budi Hartono", phone: "0812 3456 7890" }, { name: "Sari Dewi", phone: "" }] };
const dateWord = (value: string) => value ? new Date(`${value}T00:00:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";

/** One step: number or tick, title, one line of state, and a body that opens in place. */
function Step({ n, title, summary, state, open, onToggle, locked, children }: { n: number; title: string; summary: string; state: "done" | "now" | "todo"; open: boolean; onToggle: () => void; locked?: string; children: ReactNode }) {
  return <li className={css.step} data-state={locked ? "locked" : state} data-open={open || undefined}>
    <button type="button" className={css.stepHead} aria-expanded={open} disabled={!!locked} onClick={onToggle}>
      <span className={css.mark} aria-hidden="true">{locked ? <Lock size={15} /> : state === "done" ? <Check size={16} strokeWidth={3} /> : n}</span>
      <span className={css.stepText}><strong>{title}</strong><small>{locked ?? summary}</small></span>
      <span className={css.chip}>{locked ? "Terkunci" : state === "done" ? "Selesai" : state === "now" ? "Kerjakan" : "Belum"}</span>
      {!locked && <ChevronDown size={18} className={css.chev} aria-hidden="true" />}
    </button>
    {open && !locked && <div className={css.stepBody}>{children}</div>}
  </li>;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className={css.field}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function Prototype({ start, csr = false }: { start: "kosong" | "terisi"; csr?: boolean }) {
  const [data, setData] = useState<Data>(start === "terisi" ? filled : seeded);
  const [open, setOpen] = useState<StepId | null>(start === "terisi" ? "terbit" : "dasar");
  const [guest, setGuest] = useState<Guest>({ name: "", phone: "" });
  const [extras, setExtras] = useState({ beo: false, tv: true, donasi: false });
  const set = (patch: Partial<Data>) => setData(current => ({ ...current, ...patch }));

  const basicsDone = !!(data.title.trim() && data.date && data.place.trim());
  const guestsDone = data.guests.length > 0;
  const missing = [!data.title.trim() && "Nama acara", !data.date && "Tanggal", !data.place.trim() && "Tempat", !guestsDone && "Minimal 1 tamu"].filter(Boolean) as string[];
  const ready = missing.length === 0;
  const doneCount = [basicsDone, true, guestsDone, data.published].filter(Boolean).length;
  const first: StepId = !basicsDone ? "dasar" : !guestsDone ? "tamu" : "terbit";
  const toggle = (id: StepId) => setOpen(current => current === id ? null : id);
  const stateOf = (id: StepId, done: boolean): "done" | "now" | "todo" => done ? "done" : first === id ? "now" : "todo";

  function addGuest() {
    if (!guest.name.trim()) return;
    set({ guests: [...data.guests, { name: guest.name.trim(), phone: guest.phone.trim() }] });
    setGuest({ name: "", phone: "" });
  }

  return <div className={css.page}>
    <header className={css.head}>
      <div>
        <p className={css.eyebrow}>Acara baru</p>
        <h1>{data.title.trim() || "Acara tanpa nama"}</h1>
        <p className={css.meta}><span className={css.pill} data-tone={data.published ? "ok" : "draft"}>{data.published ? "Terbit" : "Draf"}</span>{data.date ? dateWord(data.date) : "Tanggal belum diisi"}{data.place.trim() ? ` · ${data.place.trim()}` : ""}</p>
      </div>
      <button type="button" className={css.primary} disabled={!ready || data.published} onClick={() => { set({ published: true }); setOpen("harih"); }}><Rocket size={16} aria-hidden="true" /> {data.published ? "Sudah terbit" : "Terbitkan"}</button>
    </header>

    <div className={css.progress} role="img" aria-label={`${doneCount} dari 4 langkah selesai`}>
      <div className={css.bar}><i style={{ width: `${doneCount * 25}%` }} /></div>
      <span>{doneCount} dari 4 langkah selesai{!data.published && ready ? ". Siap terbit." : ""}</span>
    </div>

    <div className={css.layout}>
      <ol className={css.steps} aria-label="Langkah acara">
        <Step n={1} title="Dasar acara" state={stateOf("dasar", basicsDone)} open={open === "dasar"} onToggle={() => toggle("dasar")} summary={basicsDone ? `${dateWord(data.date)} · ${data.place}` : "Nama, tanggal, dan tempat"}>
          <Field label="Nama acara"><input value={data.title} onChange={event => set({ title: event.target.value })} /></Field>
          <div className={css.two}>
            <Field label="Tanggal"><input type="date" value={data.date} onChange={event => set({ date: event.target.value })} /></Field>
            <Field label="Tempat" hint="Pilih satu atau ketik sendiri."><input value={data.place} placeholder="Nama tempat" onChange={event => set({ place: event.target.value })} /></Field>
          </div>
          <div className={css.chips} aria-label="Saran tempat">{["Kantor Werkudara, Yogyakarta", "Hotel (isi nanti)"].map(text => <button key={text} type="button" onClick={() => set({ place: text })}>{text}</button>)}</div>
        </Step>

        <Step n={2} title="Tampilan" state="done" open={open === "tampilan"} onToggle={() => toggle("tampilan")} summary="Templat Jamuan malam, warna biru">
          <p className={css.note}>Dipilih dari templat saat acara dibuat. Ganti warna atau foto sampul kapan saja; tidak menghalangi terbit.</p>
          <div className={css.row}><button type="button" className={css.ghost}>Ganti tampilan</button><button type="button" className={css.ghost}>Lihat pratinjau</button></div>
        </Step>

        <Step n={3} title="Tamu" state={stateOf("tamu", guestsDone)} open={open === "tamu"} onToggle={() => toggle("tamu")} summary={guestsDone ? `${data.guests.length} tamu` : "Tambah minimal satu tamu"}>
          {guestsDone && <ul className={css.guests}>{data.guests.map((item, index) => <li key={index}><span aria-hidden="true">{item.name.slice(0, 1)}</span><div><strong>{item.name}</strong><small>{item.phone || "Tanpa nomor"}</small></div><button type="button" className={css.link} onClick={() => set({ guests: data.guests.filter((_, at) => at !== index) })}>Hapus</button></li>)}</ul>}
          <div className={css.add}>
            <Field label="Nama tamu"><input value={guest.name} onChange={event => setGuest({ ...guest, name: event.target.value })} onKeyDown={event => { if (event.key === "Enter") addGuest(); }} /></Field>
            <Field label="WhatsApp (boleh kosong)"><input inputMode="tel" value={guest.phone} onChange={event => setGuest({ ...guest, phone: event.target.value })} onKeyDown={event => { if (event.key === "Enter") addGuest(); }} /></Field>
            <button type="button" className={css.primary} disabled={!guest.name.trim()} onClick={addGuest}><Plus size={16} aria-hidden="true" /> Tambah</button>
          </div>
          <p className={css.note}>Tamu dalam jumlah banyak? <button type="button" className={css.link}>Tempel dari Excel</button></p>
        </Step>

        <Step n={4} title="Terbit" state={stateOf("terbit", data.published)} open={open === "terbit"} onToggle={() => toggle("terbit")} summary={data.published ? "Halaman acara sudah bisa dibuka tamu" : ready ? "Semua siap. Tinggal terbitkan." : `Kurang: ${missing.join(", ")}`}>
          <ul className={css.check}>{[["Nama acara", !!data.title.trim(), "dasar"], ["Tanggal", !!data.date, "dasar"], ["Tempat", !!data.place.trim(), "dasar"], ["Minimal 1 tamu", guestsDone, "tamu"]].map(([label, ok, to]) => <li key={label as string} data-ok={ok || undefined}><span aria-hidden="true">{ok ? <Check size={14} strokeWidth={3} /> : ""}</span>{label as string}{!ok && <button type="button" className={css.link} onClick={() => setOpen(to as StepId)}>Isi sekarang</button>}</li>)}</ul>
          <button type="button" className={css.primary} disabled={!ready || data.published} onClick={() => { set({ published: true }); setOpen("harih"); }}><Rocket size={16} aria-hidden="true" /> {data.published ? "Sudah terbit" : "Terbitkan acara"}</button>
        </Step>

        <Step n={5} title="Hari acara" state="todo" open={open === "harih"} onToggle={() => toggle("harih")} locked={data.published ? undefined : "Terbuka setelah acara terbit"} summary="Check-in tamu dan unggah foto">
          <div className={css.row}><button type="button" className={css.ghost}><Users size={16} aria-hidden="true" /> Buka check-in</button><button type="button" className={css.ghost}><Camera size={16} aria-hidden="true" /> Tautan unggah foto</button></div>
        </Step>

        <Step n={6} title="Setelah acara" state="todo" open={open === "setelah"} onToggle={() => toggle("setelah")} locked={data.published ? undefined : "Terbuka setelah acara terbit"} summary="Bagikan galeri dan kirim survei">
          <div className={css.row}><button type="button" className={css.ghost}><Camera size={16} aria-hidden="true" /> Bagikan galeri ke tamu</button><button type="button" className={css.ghost}><Send size={16} aria-hidden="true" /> Kirim terima kasih dan survei</button></div>
        </Step>
      </ol>

      <aside className={css.side} aria-label="Tambahan">
        <h2>Tambahan <small>boleh dilewati</small></h2>
        {([["beo", ClipboardList, "Lembar persiapan", "Daftar makanan dan kebutuhan untuk penyedia."], ["tv", Tv, "Tayang di layar TV", "Foto acara tampil di TV kantor."], ...(csr ? [["donasi", Users, "Donasi", "Kumpulkan donasi dari tamu."] as const] : [])] as const).map(([key, Icon, label, text]) => <label key={key} className={css.extra}>
          <Icon size={18} aria-hidden="true" /><span><strong>{label}</strong><small>{text}</small></span>
          <input type="checkbox" role="switch" checked={extras[key]} onChange={() => setExtras({ ...extras, [key]: !extras[key] })} />
        </label>)}
        <p className={css.note}>{csr ? "Acara CSR: donasi ada di sini." : "Donasi hanya ada di acara CSR."} Pengaturan teknis lain ada di mode admin.</p>
      </aside>
    </div>
  </div>;
}
