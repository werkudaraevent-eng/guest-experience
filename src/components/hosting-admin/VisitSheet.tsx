"use client";

import { Copy, Download, MessageCircle } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import type { VisitPhotos as Photos } from "@/lib/hosting/gallery";
import { uploadPagePath } from "@/lib/gallery-links";
import { ConsoleButton, ConsoleButtonLink, Pill, type ConsoleTone } from "@/components/console";
import { Sheet } from "@/components/admin/shared/Sheet";
import { adminStatus } from "@/lib/hosting/admin";
import { BEO_HINT, BEO_WORD, beoFileName, beoText } from "@/lib/hosting/beo";
import { guestKey } from "@/lib/hosting/directory";
import { copyText, saveBlob, saveTextFile } from "@/lib/hosting/download";
import { SECTIONS } from "@/lib/hosting/fields";
import { DEFAULT_MEALS, mealName, type MealOption } from "@/lib/hosting/meals";
import { GUEST_WORD, rsvpLine, foodAnswers, foodLine, MINISITE_WORD, MODE_NOUN, TV_DESIGN_WORD, gaMessage, gaTarget, isGaGroup, sayDay, sayStamp, sayTimes, tvOf, tvTimes, type GuestState, type Visit } from "@/lib/hosting/visit";
import { TvPair } from "@/components/hosting/TvSlides";
import { hostingAdminApi } from "@/lib/routes";
import css from "./hosting-admin.module.css";
import { useHostingAdminHref } from "./base";

/** The same four words and colours as the phone app (belum, terkirim, dibuka, hadir). */
export const GUEST_TONE: Record<GuestState, ConsoleTone> = { belum: "neutral", terkirim: "blue", dibuka: "brass", hadir: "ok" };
const dash = (text: string | undefined | null) => text?.trim() || "";

/** One row of a grid: the label in a shaded cell, the value beside it ("-" when empty), every cell ruled like a sheet. */
function Fact({ label, value }: { label: string; value: string }) {
  return <tr><th scope="row">{label}</th><td data-empty={value ? undefined : ""}>{value || "-"}</td></tr>;
}
/** A shaded band across the grid that names the group of rows under it. */
const Band = ({ children }: { children: string }) => <tr className={css.band}><th colSpan={2} scope="colgroup">{children}</th></tr>;

/**
 * One visit with everything about it (8 Dec 2026): the event, every guest and where their
 * invitation stands, all the detail the committee filled in ("-" where it is empty), the message to
 * GA, the BEO to download, and the history of what happened, newest first. A side panel on a wide
 * screen and a sheet on a phone (the Admin standard's Daftar pattern).
 */
export function VisitSheet({ visit, today, gaGroup, meals = DEFAULT_MEALS, onClose, onSay, real = false }: {
  visit: Visit; today: string; gaGroup: string; onClose(): void; onSay(text: string, problem?: boolean): void;
  /** The meal options GA/HR keep, for the meal's name (10 Dec 2026). */
  meals?: readonly MealOption[];
  /** The real Admin: the BEO is the PDF the server makes. The prototype saves a sample text. */
  real?: boolean;
}) {
  const adminHref = useHostingAdminHref();
  const status = adminStatus(visit, today);
  const message = gaMessage(visit);
  const download = async () => {
    if (real) {
      const name = beoFileName(visit, "pdf");
      try {
        const response = await fetch(hostingAdminApi.beo(visit.id), { credentials: "same-origin", cache: "no-store" });
        if (!response.ok) {
          const failure = await response.json().catch(() => null) as { message?: string } | null;
          onSay(failure?.message || "BEO belum bisa dibuat. Coba lagi sebentar.", true); return;
        }
        saveBlob(name, await response.blob());
        onSay(`${BEO_WORD} diunduh (${name}).`);
      } catch { onSay("Tidak dapat terhubung. Periksa jaringan lalu coba lagi.", true); }
      return;
    }
    const name = beoFileName(visit);
    saveTextFile(name, beoText(visit, meals));
    onSay(`${BEO_WORD} diunduh (${name}). Prototipe: berupa teks contoh, aslinya PDF dari Journey.`);
  };
  const group = isGaGroup(gaGroup);
  const copy = async (done = "Pesan untuk GA disalin.") => {
    if (await copyText(message)) onSay(done);
    else onSay("Pesan tidak bisa disalin otomatis. Blok dan salin teksnya.", true);
  };
  const log = [...visit.log].reverse();
  const tv = tvOf(visit);
  const times = tvTimes(visit);
  const foods = foodAnswers(visit);

  return <Sheet title={visit.title} onClose={onClose} wide>
    <div className={css.pills}>
      <Pill tone={status.tone}>{status.word}</Pill>
      <Pill tone="neutral">{MINISITE_WORD[visit.minisite]}</Pill>
    </div>

    <section className={css.sheetBlock} aria-labelledby="kunjungan-acara">
      <h3 id="kunjungan-acara" className={css.blockTitle}>Acara</h3>
      <table className={css.grid}><tbody>
        <Fact label="Tanggal" value={sayDay(visit.date)} />
        <Fact label="Waktu" value={sayTimes(visit.time, visit.endTime)} />
        <Fact label="Tempat" value={visit.place} />
        <Fact label="Penanggung jawab" value={visit.pic} />
        <Fact label="Dibuat oleh" value={visit.owner} />
        <Fact label="Perusahaan" value={dash(visit.company)} />
        <Fact label="Tujuan kunjungan" value={dash(visit.purpose)} />
        <Fact label="Jumlah tamu" value={`${visit.guests.reduce((sum, guest) => sum + (visit.mode === "perusahaan" ? guest.people ?? 0 : 1), 0) || visit.guests.length} orang`} />
        <Fact label="Konsumsi" value={`${mealName(visit.meal, meals)}${visit.mealNote ? `, ${visit.mealNote}` : ""}`} />
        <Fact label="Jawaban tamu soal konsumsi" value={foods.asked ? `${foods.answered.length} dari ${visit.guests.length} menjawab${foods.needs.length ? `, ${foods.needs.length} punya kebutuhan khusus` : ""}` : "Tamu belum ditanya (hanya undangan lengkap yang bertanya)"} />
        <Fact label="Pendamping" value={dash(visit.companions)} />
        <Fact label="Pertama kali ke Werkudara" value={visit.firstVisit === "ya" ? "Ya" : visit.firstVisit === "tidak" ? "Pernah datang" : ""} />
      </tbody></table>
    </section>

    <section className={css.sheetBlock} aria-labelledby="kunjungan-tamu">
      <h3 id="kunjungan-tamu" className={css.blockTitle}>{visit.mode === "perusahaan" ? "Perusahaan" : "Tamu"} ({visit.guests.length})</h3>
      {visit.guests.length === 0 ? <p className={css.small}>Belum ada tamu.</p>
        : <div className={css.gridWrap}><table className={css.grid}>
          <thead><tr><th scope="col">{visit.mode === "perusahaan" ? "Perusahaan" : "Nama"}</th><th scope="col">{visit.mode === "perusahaan" ? "Kontak" : "Jabatan"}</th><th scope="col">Nomor WhatsApp</th><th scope="col">Konfirmasi</th><th scope="col">Makanan</th><th scope="col">Status</th></tr></thead>
          <tbody>{visit.guests.map(guest => <tr key={guest.id}>
            <td><a href={adminHref("tamu", `&tamu=${encodeURIComponent(guestKey(visit.mode, guest.phone, guest.name))}`)}><strong>{guest.name}</strong></a>{guest.people ? <span className={css.muted}> · {guest.people} orang</span> : null}</td>
            <td data-empty={(visit.mode === "perusahaan" ? guest.contact : guest.position) ? undefined : ""}>{(visit.mode === "perusahaan" ? guest.contact : guest.position) || "-"}</td>
            <td className={css.num}>{guest.phone}</td>
            <td data-empty={guest.rsvp ? undefined : ""}>{rsvpLine(guest) || "Belum menjawab"}</td>
            <td data-empty={guest.food && foodLine(guest.food) ? undefined : ""}>{guest.food ? foodLine(guest.food) || "Tanpa kebutuhan khusus" : foods.asked ? "Belum menjawab" : "-"}</td>
            <td><Pill tone={GUEST_TONE[guest.state]}>{GUEST_WORD[guest.state]}</Pill></td>
          </tr>)}</tbody>
        </table></div>}
      <p className={css.small}>{MODE_NOUN[visit.mode]} dicocokkan dengan kunjungan sebelumnya lewat nomor WhatsApp, jadi datanya tidak perlu diketik ulang.</p>
    </section>

    <section className={css.sheetBlock} aria-labelledby="kunjungan-detail">
      <h3 id="kunjungan-detail" className={css.blockTitle}>Detail kunjungan</h3>
      <table className={css.grid}><tbody>{SECTIONS.map(section => <Fragment key={section.id}>
        <Band>{section.title}</Band>
        {section.fields.map(field => <Fact key={field.key} label={field.label} value={dash(visit.details[field.key])} />)}
      </Fragment>)}</tbody></table>
    </section>

    <section className={css.sheetBlock} aria-labelledby="kunjungan-tv">
      <h3 id="kunjungan-tv" className={css.blockTitle}>Layar TV di lobi</h3>
      <TvPair visit={visit} />
      <table className={css.grid}><tbody>
        <Fact label="Sambutan tampil" value={`${times.sambutan.day}, ${times.sambutan.range}${times.estimated ? " (perkiraan)" : ""}`} />
        <Fact label="Terima kasih tampil" value={tv.thanksOn ? `${times["terima-kasih"].day}, ${times["terima-kasih"].range}${times.estimated ? " (perkiraan)" : ""}` : "Tidak dipasang"} />
        <Fact label="Desain" value={TV_DESIGN_WORD[tv.design]} />
        {tv.design === "foto" && <Fact label="Foto latar" value={tv.photo ? "Sudah diunggah" : "Belum ada"} />}
        <Fact label="Nama di layar" value={tv.name} />
        <Fact label="Baris di bawah nama" value={tv.note} />
        <Fact label="Ucapan terima kasih" value={tv.thanks} />
      </tbody></table>
      <p className={css.small}>Dibuat otomatis dari kunjungan; pembuatnya bisa mengubahnya di aplikasi Hosting.</p>
    </section>

    <section className={css.sheetBlock} aria-labelledby="kunjungan-ga">
      <h3 id="kunjungan-ga" className={css.blockTitle}>Pesan untuk tim GA</h3>
      <div className={css.pills}><Pill tone={visit.gaSent ? "ok" : "warn"}>{visit.gaSent ? "Sudah dikirim" : "Belum dikirim"}</Pill></div>
      <pre className={css.message} tabIndex={0} aria-label="Isi pesan untuk tim GA">{message}</pre>
      <div className={css.actions}>
        <ConsoleButton icon={<Copy size={16} aria-hidden />} onClick={() => void copy()}>Salin pesan</ConsoleButton>
        <ConsoleButtonLink href={gaTarget(message, gaGroup).href} target="_blank" rel="noopener noreferrer" icon={<MessageCircle size={16} aria-hidden />}
          onClick={group ? () => void copy("Pesan disalin, tempel di grup GA.") : undefined}>{group ? "Buka grup GA" : "Buka di WhatsApp"}</ConsoleButtonLink>
      </div>
      <p className={css.small}>{group ? "Tombol membuka grup GA dari Pengaturan; pesannya disalin dulu, tinggal ditempel." : "Grup GA belum diisi di Pengaturan, jadi WhatsApp meminta memilih penerimanya."}</p>
    </section>

    <section className={css.sheetBlock} aria-labelledby="kunjungan-beo">
      <h3 id="kunjungan-beo" className={css.blockTitle}>BEO</h3>
      <ConsoleButton icon={<Download size={16} aria-hidden />} onClick={() => void download()}>Unduh {BEO_WORD}</ConsoleButton>
      <p className={css.small}>{BEO_HINT}</p>
    </section>

    {real && <AdminPhotos visitId={visit.id} />}

    <section className={css.sheetBlock} aria-labelledby="kunjungan-riwayat">
      <h3 id="kunjungan-riwayat" className={css.blockTitle}>Riwayat</h3>
      {log.length === 0 ? <p className={css.small}>Belum ada catatan.</p>
        : <div className={css.gridWrap}><table className={css.grid}>
          <thead><tr><th scope="col">Waktu</th><th scope="col">Kejadian</th></tr></thead>
          <tbody>{log.map((entry, index) => <tr key={`${entry.at}-${index}`}><td className={css.num}><time dateTime={entry.at}>{sayStamp(entry.at)}</time></td><td>{entry.text}</td></tr>)}</tbody>
        </table></div>}
    </section>
  </Sheet>;
}

/** Foto kunjungan (10 Dec 2026): the upload link and the photos, each opening its original. Managed in the Hosting app. */
function AdminPhotos({ visitId }: { visitId: string }) {
  const [data, setData] = useState<(Photos & { ready: boolean }) | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(hostingAdminApi.photos(visitId), { credentials: "same-origin", cache: "no-store" })
      .then(response => response.ok ? response.json() as Promise<{ data: Photos & { ready: boolean } }> : Promise.reject(new Error()))
      .then(body => { if (live) setData(body.data); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [visitId]);
  return <section className={css.sheetBlock} aria-labelledby="kunjungan-foto">
    <h3 id="kunjungan-foto" className={css.blockTitle}>Foto kunjungan{data?.photos.length ? ` (${data.photos.length})` : ""}</h3>
    {failed ? <p className={css.small}>Foto belum termuat. Tutup lalu buka lagi.</p>
      : !data ? <p className={css.small}>Memuat foto…</p>
      : !data.ready ? <p className={css.small}>Foto kunjungan sedang disiapkan.</p>
      : <>
        <p className={css.small}>{data.link
          ? <>Tautan unggah {data.link.active ? "aktif" : "mati"}{data.link.toTv ? ", foto langsung ke TV" : ""}: <span className={css.num}>{uploadPagePath(data.link.token)}</span></>
          : "Belum ada tautan unggah. Pembuat kunjungan atau HR/GA membuatnya di aplikasi Hosting."}</p>
        {data.photos.length > 0 && <ul className={css.photoGrid}>{data.photos.map((photo, index) => <li key={photo.id}>
          <a href={hostingAdminApi.photo(visitId, photo.id)} className={css.photoTile} aria-label={`Unduh foto ${index + 1}${photo.onTv ? " (tampil di TV)" : ""}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived storage address, not optimisable */}
            <img src={photo.thumb} alt="" loading="lazy" decoding="async" />
            {photo.onTv && <span className={css.photoBadge}>TV</span>}
          </a>
        </li>)}</ul>}
      </>}
  </section>;
}
