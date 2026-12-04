"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { CalendarDays, ChevronDown, CircleAlert, CircleCheck, Clock, ImageUp, MapPin, Phone, Plus, Send, Trash2 } from "lucide-react";
import css from "./admin-samping.module.css";
import p from "./pola.module.css";

/*
 * Pattern "Formulir" (form), shown on Isi halaman: parts that fold open one at a time with "Perlu
 * diisi" on the unfinished ones, labels and examples on every field, saving by itself with the
 * status always in view, a live preview that marks the part being filled, and Terbitkan naming what
 * is still missing. Sample data only.
 */

type Part = "sampul" | "sambutan" | "agenda" | "lokasi" | "kontak";
type Values = { title: string; date: string; time: string; greeting: string; agenda: { time: string; what: string }[]; place: string; address: string; maps: string; contact: string; phone: string };
const START: Values = {
  title: "Kunjungan PT Sinar Abadi", date: "2026-12-07", time: "09:00",
  greeting: "Selamat datang di Werkudara. Kami senang menyambut tim PT Sinar Abadi hari ini.",
  agenda: [{ time: "09:00", what: "Penyambutan di lobi" }, { time: "09:30", what: "Tur kantor dan studio" }, { time: "", what: "Makan siang bersama" }],
  place: "Kantor Werkudara Yogyakarta", address: "Jalan Kaliurang, Sleman", maps: "", contact: "", phone: "",
};
const PARTS: { key: Part; label: string; icon: typeof Clock }[] = [
  { key: "sampul", label: "Sampul", icon: ImageUp }, { key: "sambutan", label: "Sambutan", icon: Send }, { key: "agenda", label: "Agenda", icon: Clock },
  { key: "lokasi", label: "Lokasi", icon: MapPin }, { key: "kontak", label: "Kontak panitia", icon: Phone },
];
const phoneOk = (value: string) => /^(\+62|62|0)8[\d\s-]{7,14}$/.test(value.trim());

function missing(values: Values, part: Part): string | null {
  switch (part) {
    case "sampul": return values.title.trim() && values.date ? null : "Judul dan tanggal";
    case "sambutan": return values.greeting.trim().length >= 20 ? null : "Kalimat sambutan";
    case "agenda": { const gaps = values.agenda.filter(item => !item.time || !item.what.trim()).length; return values.agenda.length === 0 ? "Minimal satu kegiatan" : gaps ? `${gaps} kegiatan belum ada jamnya` : null; }
    case "lokasi": return values.place.trim() && values.address.trim() ? null : "Nama tempat dan alamat";
    case "kontak": return values.contact.trim() && phoneOk(values.phone) ? null : "Nama dan nomor panitia";
  }
}
function summary(values: Values, part: Part): string {
  switch (part) {
    case "sampul": return `${values.title || "Tanpa judul"} · ${dateLabel(values.date)}${values.time ? `, ${values.time.replace(":", ".")}` : ""}`;
    case "sambutan": return values.greeting || "Belum ada sambutan";
    case "agenda": return `${values.agenda.length} kegiatan`;
    case "lokasi": return values.place || "Belum ada tempat";
    case "kontak": return values.contact ? `${values.contact} · ${values.phone}` : "Belum ada kontak";
  }
}
function dateLabel(value: string): string {
  if (!value) return "tanggal belum diisi";
  const [y, m, d] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function EditorPage({ onToast }: { onToast: (text: string) => void }) {
  const [values, setValues] = useState(START);
  const [open, setOpen] = useState<Part | null>("agenda");
  const [saved, setSaved] = useState<{ state: "saved" | "saving"; at: string }>({ state: "saved", at: "10.42" });
  const [view, setView] = useState<"isi" | "pratinjau">("isi");
  const [checked, setChecked] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const preview = useRef<HTMLDivElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    preview.current?.querySelector(`[data-part="${open}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);

  const change = (patch: Partial<Values>) => {
    setValues(previous => ({ ...previous, ...patch }));
    setSaved(previous => ({ ...previous, state: "saving" }));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const now = new Date();
      setSaved({ state: "saved", at: `${String(now.getHours()).padStart(2, "0")}.${String(now.getMinutes()).padStart(2, "0")}` });
    }, 900);
  };
  const gaps = PARTS.filter(part => missing(values, part.key));
  const publish = () => {
    setChecked(true);
    if (gaps.length) { setOpen(gaps[0].key); setView("isi"); return; }
    onToast("Perubahan diterbitkan. Tamu langsung melihat versi baru.");
  };

  return <div className={p.editor}>
    <div className={p.editorBar}>
      <span className={p.saveState} data-state={saved.state} role="status">{saved.state === "saving" ? "Menyimpan…" : <><CircleCheck size={16} aria-hidden="true" /> Tersimpan {saved.at}</>}</span>
      {gaps.length > 0 && <button type="button" className={p.gapLink} onClick={() => { setOpen(gaps[0].key); setView("isi"); }}><CircleAlert size={16} aria-hidden="true" /> {gaps.length} bagian perlu diisi</button>}
      <button type="button" className={css.primary} onClick={publish}><Send size={17} aria-hidden="true" /> Terbitkan perubahan</button>
    </div>

    {checked && gaps.length > 0 && <div className={p.callout} role="alert">
      <CircleAlert size={20} aria-hidden="true" />
      <div><strong>Belum bisa diterbitkan. Lengkapi dulu:</strong>
        <ul>{gaps.map(part => <li key={part.key}><button type="button" onClick={() => { setOpen(part.key); setView("isi"); }}>{part.label}: {missing(values, part.key)}</button></li>)}</ul>
      </div>
    </div>}

    <div className={p.viewSwitch} role="tablist" aria-label="Tampilan">
      <button type="button" role="tab" aria-selected={view === "isi"} onClick={() => setView("isi")}>Isi</button>
      <button type="button" role="tab" aria-selected={view === "pratinjau"} onClick={() => setView("pratinjau")}>Pratinjau</button>
    </div>

    <div className={p.editorGrid} data-view={view}>
      <div className={p.parts}>
        {PARTS.map(part => {
          const gap = missing(values, part.key);
          const isOpen = open === part.key;
          return <section key={part.key} className={p.part} data-open={isOpen || undefined}>
            <h2 className={p.partHeading}>
              <button type="button" className={p.partHead} aria-expanded={isOpen} aria-controls={`bagian-${part.key}`} onClick={() => setOpen(isOpen ? null : part.key)}>
                <span className={p.partMark} data-gap={gap ? true : undefined}>{gap ? <CircleAlert size={20} aria-hidden="true" /> : <CircleCheck size={20} aria-hidden="true" />}</span>
                <span className={p.partText}><strong>{part.label}</strong><small>{gap && !isOpen ? gap : summary(values, part.key)}</small></span>
                {gap && <span className={p.gapBadge}>Perlu diisi</span>}
                <ChevronDown size={18} aria-hidden="true" className={p.partChevron} />
              </button>
            </h2>
            {isOpen && <div id={`bagian-${part.key}`} className={p.partBody}><PartFields part={part.key} values={values} change={change} show={checked} /></div>}
          </section>;
        })}
      </div>

      <aside className={p.previewWrap} aria-label="Pratinjau halaman tamu">
        <div className={p.previewHead}><span>Pratinjau</span><small>Berubah saat Anda mengetik</small></div>
        <div className={p.phone}>
          <div ref={preview} className={p.screen}>
            <Block part="sampul" open={open} onPick={setOpen}>
              <div className={p.pvHero}><small>Welcome</small><strong>{values.title || "Judul acara"}</strong><span><CalendarDays size={14} aria-hidden="true" /> {dateLabel(values.date)}{values.time && ` · ${values.time.replace(":", ".")}`}</span></div>
            </Block>
            <Block part="sambutan" open={open} onPick={setOpen}><p className={p.pvText}>{values.greeting || "Kalimat sambutan tampil di sini."}</p></Block>
            <Block part="agenda" open={open} onPick={setOpen}>
              <h3 className={p.pvTitle}>Agenda</h3>
              <ol className={p.pvAgenda}>{values.agenda.map((item, index) => <li key={index}><b>{item.time ? item.time.replace(":", ".") : "--.--"}</b><span>{item.what || "Kegiatan"}</span></li>)}</ol>
            </Block>
            <Block part="lokasi" open={open} onPick={setOpen}>
              <h3 className={p.pvTitle}>Lokasi</h3><p className={p.pvText}><strong>{values.place || "Nama tempat"}</strong><br />{values.address || "Alamat"}</p>
            </Block>
            <Block part="kontak" open={open} onPick={setOpen}>
              <h3 className={p.pvTitle}>Butuh bantuan?</h3><p className={p.pvText}>{values.contact ? `${values.contact} · ${values.phone}` : "Kontak panitia tampil di sini."}</p>
            </Block>
          </div>
        </div>
      </aside>
    </div>
  </div>;
}

/** One part of the guest page in the preview: marked while its fields are open; a tap opens them. */
function Block({ part, open, onPick, children }: { part: Part; open: Part | null; onPick: (part: Part) => void; children: ReactNode }) {
  return <div className={p.pvBlock} data-part={part} data-active={open === part || undefined} role="button" tabIndex={0} aria-label={`Ubah ${PARTS.find(item => item.key === part)!.label}`}
    onClick={() => onPick(part)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onPick(part); } }}>{children}</div>;
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string | false; children: ReactNode }) {
  return <div className={p.field}>
    <label className={p.label} htmlFor={id}>{label}</label>
    {children}
    {error ? <small className={p.error}>{error}</small> : hint && <small className={p.hint}>{hint}</small>}
  </div>;
}

function PartFields({ part, values, change, show }: { part: Part; values: Values; change: (patch: Partial<Values>) => void; show: boolean }) {
  if (part === "sampul") return <>
    <Field id="judul" label="Judul acara" hint="Tampil besar di bagian atas halaman tamu." error={show && !values.title.trim() && "Isi judul acara."}>
      <input id="judul" className={p.input} value={values.title} placeholder="Contoh: Kunjungan PT Sinar Abadi" onChange={event => change({ title: event.target.value })} />
    </Field>
    <div className={p.twoCols}>
      <Field id="tanggal" label="Tanggal"><input id="tanggal" type="date" className={p.input} value={values.date} onChange={event => change({ date: event.target.value })} /></Field>
      <Field id="jam" label="Jam mulai"><input id="jam" type="time" className={p.input} value={values.time} onChange={event => change({ time: event.target.value })} /></Field>
    </div>
    <div className={p.field}>
      <span className={p.label}>Foto sampul</span>
      <div className={p.drop}><span className={p.dropThumb} aria-hidden="true" /><span><strong>foto-lobi.jpg</strong><small>Foto mendatar, minimal lebar 1600 px</small></span><button type="button" className={css.secondary}>Ganti foto</button></div>
    </div>
  </>;
  if (part === "sambutan") return <Field id="sambutan" label="Kalimat sambutan" hint={`${values.greeting.length}/280 huruf. Satu atau dua kalimat yang hangat.`} error={show && values.greeting.trim().length < 20 && "Tulis minimal satu kalimat (20 huruf)."}>
    <textarea id="sambutan" className={p.input} rows={4} maxLength={280} value={values.greeting} placeholder="Contoh: Selamat datang di Werkudara…" onChange={event => change({ greeting: event.target.value })} />
  </Field>;
  if (part === "agenda") return <div className={p.field}>
    <span className={p.label} id="agenda-label">Kegiatan</span>
    <ol className={p.agendaRows} aria-labelledby="agenda-label">{values.agenda.map((item, index) => {
      const set = (patch: Partial<{ time: string; what: string }>) => change({ agenda: values.agenda.map((row, at) => at === index ? { ...row, ...patch } : row) });
      return <li key={index} data-gap={!item.time || !item.what.trim() || undefined}>
        <input type="time" className={p.input} value={item.time} aria-label={`Jam kegiatan ${index + 1}`} onChange={event => set({ time: event.target.value })} />
        <input className={p.input} value={item.what} placeholder="Contoh: Tur kantor" aria-label={`Nama kegiatan ${index + 1}`} onChange={event => set({ what: event.target.value })} />
        <button type="button" className={css.iconButton} aria-label={`Hapus kegiatan ${index + 1}`} onClick={() => change({ agenda: values.agenda.filter((_, at) => at !== index) })}><Trash2 size={17} aria-hidden="true" /></button>
        {(!item.time || !item.what.trim()) && <small className={p.error}>{!item.time ? "Isi jamnya." : "Isi nama kegiatannya."}</small>}
      </li>;
    })}</ol>
    <button type="button" className={`${css.secondary} ${p.addRow}`} onClick={() => change({ agenda: [...values.agenda, { time: "", what: "" }] })}><Plus size={17} aria-hidden="true" /> Tambah kegiatan</button>
  </div>;
  if (part === "lokasi") return <>
    <Field id="tempat" label="Nama tempat" error={show && !values.place.trim() && "Isi nama tempat."}><input id="tempat" className={p.input} value={values.place} placeholder="Contoh: Kantor Werkudara Yogyakarta" onChange={event => change({ place: event.target.value })} /></Field>
    <Field id="alamat" label="Alamat" error={show && !values.address.trim() && "Isi alamat."}><textarea id="alamat" className={p.input} rows={2} value={values.address} placeholder="Nama jalan dan kawasan" onChange={event => change({ address: event.target.value })} /></Field>
    <Field id="maps" label="Tautan Google Maps (boleh kosong)" hint="Buka Google Maps, ketuk Bagikan, lalu tempel tautannya di sini."><input id="maps" className={p.input} value={values.maps} inputMode="url" placeholder="https://maps.app.goo.gl/…" onChange={event => change({ maps: event.target.value })} /></Field>
  </>;
  return <>
    <Field id="kontak" label="Nama panitia" error={show && !values.contact.trim() && "Isi nama panitia yang bisa dihubungi."}><input id="kontak" className={p.input} value={values.contact} placeholder="Contoh: Dewi" onChange={event => change({ contact: event.target.value })} /></Field>
    <Field id="kontak-wa" label="Nomor WhatsApp panitia" hint="Tamu bisa menghubungi nomor ini langsung dari halaman." error={show && !phoneOk(values.phone) && (values.phone.trim() ? "Nomor belum benar. Contoh: 0812 3456 7890." : "Isi nomor WhatsApp panitia.")}>
      <input id="kontak-wa" className={p.input} value={values.phone} inputMode="tel" placeholder="0812 3456 7890" onChange={event => change({ phone: event.target.value })} />
    </Field>
  </>;
}
