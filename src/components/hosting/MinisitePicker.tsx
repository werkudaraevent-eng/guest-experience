"use client";

import { Check, X } from "lucide-react";
import { MINISITE_WORD, sayDay, sayTimes, type Minisite } from "@/lib/hosting/visit";
import css from "./minisite.module.css";

/** What the guest page is called to the person making the visit, with one line under it. */
export const MINISITE_CHOICES: { value: Minisite; label: string; sub: string }[] = [
  { value: "tidak", label: "Tanpa", sub: "Teks WhatsApp saja" },
  { value: "panduan", label: "Panduan", sub: "Aplikasi panduan ke Werkudara" },
  { value: "lengkap", label: "Lengkap", sub: "Seperti undangan acara" },
];

/** What the miniature shows: the visit as typed so far (any part may still be empty). */
export type PreviewEvent = { title: string; date: string; time: string; endTime: string; place: string };

const label = (event: PreviewEvent) => ({
  title: event.title.trim() || "Nama kunjungan",
  when: event.date ? `${sayDay(event.date)} · ${sayTimes(event.time || "10:00", event.endTime)}` : "Tanggal kunjungan",
  place: event.place.trim() || "Kantor Werkudara",
});

const DESCRIBE: Record<Minisite, string> = {
  tidak: "Tanpa halaman: tamu hanya menerima teks WhatsApp",
  panduan: "Aplikasi panduan ke Werkudara: foto kantor, waktu, tempat, dan cara menuju kantor",
  lengkap: "Undangan lengkap seperti acara: judul, waktu, tempat, panduan, dan tombol konfirmasi hadir",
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
    <div className={css.phone} role="img" aria-label={`${DESCRIBE[kind]}. ${text.title}, ${text.when}.`} data-kind={kind}>
      {kind === "tidak" && <div className={css.none}>
        <span className={css.noneMark}><X aria-hidden strokeWidth={2.4} /></span>
        <b>Tanpa halaman</b>
        <span>Tamu hanya menerima teks WhatsApp</span>
      </div>}
      {kind === "panduan" && <div className={css.screen} aria-hidden>
        <div className={css.top}><span className={css.logo} /><span className={css.lang}>ID <i /> EN</span><span className={css.menu}>MENU</span></div>
        <div className={`${css.photo} ${css.photoOffice}`} />
        <div className={css.body}>
          <p className={css.kicker}>YOUR VISIT TO WERKUDARA</p>
          <p className={css.sub}>A Little Guide Before We Meet</p>
          <div className={css.card}><b>{text.title}</b><span>{text.when}</span><span>{text.place}</span></div>
          <p className={css.rowTitle}>Cara menuju kantor</p>
          <div className={`${css.photo} ${css.photoMap}`} />
        </div>
      </div>}
      {kind === "lengkap" && <div className={css.screen} aria-hidden>
        <div className={`${css.photo} ${css.photoInvite}`}>
          <span className={css.inviteTag}>UNDANGAN</span>
          <p className={css.inviteTitle}>{text.title}</p>
          <span className={css.inviteWhen}>{text.when}</span>
        </div>
        <div className={css.body}>
          <div className={css.tabs}><b>Acara</b><span>Panduan</span><span>Tamu</span></div>
          <div className={css.facts}><span>Waktu</span><b>{text.when}</b><span>Tempat</span><b>{text.place}</b></div>
          <p className={css.rowTitle}>Konfirmasi kehadiran</p>
          <div className={css.rsvp}><b>Hadir</b><span>Tidak hadir</span></div>
        </div>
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
      {MINISITE_CHOICES.map(choice => <div key={choice.value} className={css.choiceItem}>
        <button type="button" role="radio" aria-checked={value === choice.value} className={css.choice} onClick={() => onChange(choice.value)}>
          <span className={css.choiceHead}><b>{choice.label}</b>{value === choice.value && <Check size={16} strokeWidth={3} aria-hidden />}</span>
          <span className={css.choiceSub}>{choice.sub}</span>
        </button>
        <button type="button" className={css.link} onClick={() => onDetail(choice.value)} aria-label={`Lihat detail ${MINISITE_WORD[choice.value].toLowerCase()}`}>Lihat detail</button>
      </div>)}
    </div>
    <div className={css.preview}><MiniSite kind={value} event={event} /></div>
  </div>;
}

const CONTAINS: Record<Minisite, string[]> = {
  tidak: ["Tamu hanya menerima teks WhatsApp.", "Tidak ada link, jadi status Dibuka tidak tersedia.", "Cukup untuk tamu yang hanya perlu tahu waktu dan tempat."],
  panduan: ["Aplikasi panduan ke Werkudara: foto kantor, waktu, dan tempat.", "Peta dan cara menuju kantor.", "Kontak PIC kalau tamu tersesat.", "Tanpa konfirmasi hadir."],
  lengkap: ["Halaman undangan seperti di acara: judul, foto, waktu, dan tempat.", "Panduan menuju kantor di halaman yang sama.", "Tamu menjawab hadir atau tidak hadir.", "Status Dibuka dan Hadir terlihat di Hasil undangan."],
};

/**
 * The detail of one choice: the miniature large with this visit's own name, time and place, what
 * the guest gets in it, and the WhatsApp text they receive (with the link, when there is one).
 */
export function MinisiteDetailBody({ kind, event, message }: { kind: Minisite; event: PreviewEvent; message: string }) {
  return <>
    <div className={css.detailStage}><MiniSite kind={kind} event={event} /></div>
    <ul className={css.contains} aria-label="Isi halaman">{CONTAINS[kind].map(line => <li key={line}><Check size={16} strokeWidth={3} aria-hidden /><span>{line}</span></li>)}</ul>
    <p className={css.detailLabel}>Pesan WhatsApp yang diterima tamu</p>
    <p className={css.bubble} aria-label="Contoh pesan untuk tamu">{message}</p>
    <p className={css.detailNote}>Link tamu dibuat setelah kunjungan dibuat. Di sini hanya contoh dengan data yang sudah kamu isi.</p>
  </>;
}
