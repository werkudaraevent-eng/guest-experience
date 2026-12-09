"use client";

import { CalendarDays, Check, ChevronDown, ChevronRight, Clock3, MapPin, X } from "lucide-react";
import { MINISITE_WORD, sayDay, sayTimes, type Minisite } from "@/lib/hosting/visit";
import css from "./minisite.module.css";

/** What the guest page is called to the person making the visit, with one line under it. */
export const MINISITE_CHOICES: { value: Minisite; label: string; sub: string }[] = [
  { value: "tidak", label: "Tanpa", sub: "Hanya teks WA" },
  { value: "panduan", label: "Panduan", sub: "Web Your Visit" },
  { value: "lengkap", label: "Lengkap", sub: "Dari data kunjungan" },
];

/** What the miniature shows: the visit as typed so far (any part may still be empty). */
export type PreviewEvent = { title: string; date: string; time: string; endTime: string; place: string };

const label = (event: PreviewEvent) => ({
  title: event.title.trim() || "Nama kunjungan",
  day: event.date ? sayDay(event.date) : "Tanggal kunjungan",
  time: sayTimes(event.time || "10:00", event.endTime),
  place: event.place.trim() || "Kantor Werkudara",
});

const DESCRIBE: Record<Minisite, string> = {
  tidak: "Tanpa halaman: tamu hanya menerima teks WhatsApp",
  panduan: "Aplikasi Panduan ke Werkudara yang sudah ada, sama untuk semua tamu: Your Visit to Werkudara, A Little Guide Before We Meet",
  lengkap: "Undangan lengkap dari data kunjungan: judul, tanggal, jam, tempat, tombol konfirmasi kedatangan, dan tab Cara datang, Jadwal, Kontak",
};

/**
 * A phone in miniature showing what the guest opens. It draws the real look in small (the guide's
 * cream-white page with the office photo and the blue serif title; the invitation with the photo
 * under the title and the reply buttons) with this visit's own name, time and place. Everything is
 * sized in em from the width it is given, so the same drawing serves the small one beside the
 * choices and the large one in the detail. It is a picture, so screen readers get one sentence.
 */
export function MiniSite({ kind, event }: { kind: Minisite; event: PreviewEvent }) {
  const text = label(event);
  return <div className={css.stage}>
    <div className={css.phone} role="img" aria-label={kind === "lengkap" ? `${DESCRIBE[kind]}. ${text.title}, ${text.day}, ${text.time}.` : `${DESCRIBE[kind]}.`} data-kind={kind}>
      {kind === "tidak" && <div className={css.none}>
        <span className={css.noneMark}><X aria-hidden strokeWidth={2.4} /></span>
        <b>Tanpa halaman</b>
        <span>Tamu hanya menerima teks WhatsApp</span>
      </div>}
      {kind === "panduan" && <div className={css.cover} aria-hidden>
        <p className={css.coverTitle}>Your Visit<br />to Werkudara</p>
        <p className={css.coverSub}>A Little Guide Before We Meet</p>
        <ChevronDown className={css.chevron} strokeWidth={1.6} />
      </div>}
      {kind === "lengkap" && <div className={css.screen} aria-hidden>
        <div className={`${css.photo} ${css.photoInvite}`}>
          <span className={css.logo} /><span className={css.langPill}><b>ID</b><i>EN</i></span>
          <span className={css.inviteTag}>SELAMAT DATANG DI WERKUDARA</span>
          <p className={css.inviteTitle}>{text.title}</p>
        </div>
        <div className={css.body}>
          <p className={css.lead}>Kami senang Anda akan berkunjung. Semua yang perlu Anda tahu sebelum datang ada di sini.</p>
          <div className={css.facts}>
            <CalendarDays /><span>{text.day}</span>
            <Clock3 /><span>{text.time}</span>
            <MapPin /><span>{text.place}</span>
          </div>
          <span className={css.cta}>Konfirmasi kedatangan</span>
          <p className={css.rowTitle}>Jelajahi</p>
          <span className={css.tile}><b>Tentang kunjungan</b><i>Tujuan dan topik yang dibahas</i></span>
        </div>
        <div className={css.tabbar}><b>Beranda</b><span>Cara datang</span><span>Jadwal</span><span>Kontak</span></div>
      </div>}
    </div>
  </div>;
}

/**
 * The three choices on the left (2/5 of the width) and the miniature of the chosen one on the right
 * (3/5). Each choice has its own link to read about it in full, which shows it large with the
 * visit's own details (so it is best placed after the rest of the form is filled in).
 */
export function MinisitePicker({ value, onChange, event, onDetail }: { value: Minisite; onChange(next: Minisite): void; event: PreviewEvent; onDetail(kind: Minisite): void }) {
  return <div className={css.picker}>
    <div className={css.choices} role="radiogroup" aria-label="Halaman undangan (minisite)">
      {MINISITE_CHOICES.map(choice => <div key={choice.value} className={css.choiceRow} data-checked={value === choice.value}>
        <button type="button" role="radio" aria-checked={value === choice.value} className={css.choice} onClick={() => onChange(choice.value)}>
          <span className={css.dot} aria-hidden>{value === choice.value && <Check size={12} strokeWidth={3.5} />}</span>
          <span className={css.choiceText}><b>{choice.label}</b><span>{choice.sub}</span></span>
        </button>
      </div>)}
    </div>
    <div className={css.preview}>
      <MiniSite kind={value} event={event} />
      <button type="button" className={css.detailLink} onClick={() => onDetail(value)} aria-label={`Lihat detail ${MINISITE_WORD[value].toLowerCase()}`}>Lihat detail<ChevronRight size={16} aria-hidden /></button>
    </div>
  </div>;
}

const CONTAINS: Record<Minisite, string[]> = {
  tidak: ["Tamu hanya menerima teks WhatsApp.", "Tidak ada link, jadi status Dibuka tidak tersedia.", "Cukup untuk tamu yang hanya perlu tahu waktu dan tempat."],
  panduan: ["Memakai Panduan ke Werkudara yang sudah ada, tanpa diubah.", "Sambutan, cara ke sini (peta, belokan, titik temu), dan galeri kantor.", "Bahasa Indonesia dan English.", "Sama untuk semua tamu: tanpa nama kunjungan, jadwal, atau konfirmasi, dan status Dibuka tidak tersedia."],
  lengkap: ["Dibuat dari data kunjungan: nama, tanggal, jam, dan tempat.", "Tamu menekan Konfirmasi kedatangan: hadir atau tidak hadir.", "Tab Cara datang berisi panduan ke Werkudara (peta dan belokan), ditambah Jadwal dan Kontak PIC.", "Status Dibuka dan Hadir terlihat di kartu Undangan."],
};

/**
 * The detail of one choice: the miniature large with this visit's own name, time and place, what
 * the guest gets in it, and the WhatsApp text they receive (with the link, when there is one).
 */
export function MinisiteDetailBody({ kind, event, message, note = "Link dibuat setelah kunjungan dibuat. Di sini hanya contoh dengan data yang sudah kamu isi." }: { kind: Minisite; event: PreviewEvent; message: string; note?: string }) {
  return <>
    <div className={css.detailStage}><MiniSite kind={kind} event={event} /></div>
    <ul className={css.contains} aria-label="Isi halaman">{CONTAINS[kind].map(line => <li key={line}><Check size={16} strokeWidth={3} aria-hidden /><span>{line}</span></li>)}</ul>
    <p className={css.detailLabel}>Pesan WhatsApp yang diterima tamu</p>
    <p className={css.bubble} aria-label="Contoh pesan untuk tamu">{message}</p>
    <p className={css.detailNote}>{note}</p>
  </>;
}
