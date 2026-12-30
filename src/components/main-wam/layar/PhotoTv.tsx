"use client";

import type { ReactNode } from "react";
import { cx } from "@/components/main-wam/ui";
import type { BingoLayar, LayarPhoto, WahanaLayar } from "@/lib/main-wam/layar";
import { wibClock } from "@/lib/main-wam/layar";
import { Badge, Clock, Count, TimeLeft, TvFrame } from "./TvFrame";
import css from "./tv.module.css";

/** The newest photos sah: one large, two beside it. The caption sits under the photo, never over it. */
function Photos({ photos, empty }: { photos: LayarPhoto[]; empty: ReactNode }) {
  if (!photos.length) return <div className={css.photoEmpty}><p>{empty}</p></div>;
  return (
    <ul className={cx(css.photos, photos.length === 1 && css.photosOne, photos.length === 2 && css.photosTwo)} aria-label="Foto sah terbaru">
      {photos.map(photo => (
        <li key={photo.id} className={css.photo}>
          {/* A private photo behind a short-lived storage address: a plain <img>. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt={`${photo.title}${photo.team ? `, ${photo.team.name}` : ""}`} decoding="async" />
          <div className={css.photoText}>
            {photo.team && <Badge group={photo.team.number} size="s" />}
            <p><b>{photo.title}</b>{photo.team && <span>{photo.team.name}</span>}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Layar TV BNS DOSE Experience: squares sah by everyone together and the newest photos. No ranking, no points. */
export function BingoTv({ view, left, stale }: { view: BingoLayar; left: number | null; stale?: boolean }) {
  const running = view.phase === "jalan";
  const band = view.phase === "selesai"
    ? { lead: "Terima kasih", text: "Waktu BNS Bingo Thriller habis. Foto yang menunggu tetap diperiksa panitia." }
    : { lead: "Cara main", text: "Buka Agenda di aplikasi WAM, tekan Buka game, pilih kotak, lalu kirim fotonya." };
  return (
    <TvFrame game="BNS Bingo Thriller" sub={view.venue} stale={stale} band={band}
      clock={running ? (view.gate ? null : <TimeLeft seconds={left} />) : view.phase === "belum" ? <Clock label="Mulai" value={wibClock(view.startsAt)} /> : null}
      tag={running ? { text: "Langsung", live: true } : { text: view.phase === "belum" ? "Belum mulai" : "Selesai" }}>
      <div className={cx(css.main, css.mainPhotos)}>
        <aside className={css.side}>
          <h1 className={css.titleM}>Enam belas misi foto, satu malam</h1>
          <div className={css.panel}>
            <Count label="Kotak sah semua kelompok" value={view.done} of={`dari ${view.total} kotak`} total={view.total} left="sudah sah" live={running} />
            <hr className={css.rule} />
            <p className={css.fact}><b>{view.waiting}</b><span>foto sedang diperiksa panitia</span></p>
          </div>
        </aside>
        <Photos photos={view.photos} empty="Foto pertama yang sah tampil di sini." />
      </div>
    </TvFrame>
  );
}

/** Layar TV Wahana: rides done with a photo sah, who is riding what now, and the newest photos. */
export function WahanaTv({ view, left, stale }: { view: WahanaLayar; left: number | null; stale?: boolean }) {
  const phase = view.phase ?? "jalan";
  return (
    <TvFrame game="Jatim Park Time Bank Race" stale={stale} sub="Jatim Park 1"
      clock={phase === "jalan" ? <TimeLeft seconds={left} /> : phase === "belum" && view.startsAt ? <Clock label="Mulai" value={wibClock(view.startsAt)} /> : null}
      tag={phase === "jalan" ? { text: "Langsung", live: true } : { text: phase === "belum" ? "Belum mulai" : "Selesai" }}
      band={phase === "selesai" ? { lead: "Terima kasih", text: "Waktu habis. Foto yang menunggu tetap diperiksa panitia." } : { lead: "Cara main", text: "Ambil slot di aplikasi WAM, naik wahananya, lalu minta teman memotret dari luar pagar.", end: "Paling banyak 3 wahana per orang" }}>
      <div className={cx(css.main, css.mainPhotos)}>
        <aside className={css.side}>
          <h1 className={css.titleM}>Naik wahana, kirim fotonya</h1>
          <div className={css.panel}>
            <p className={css.panelLabel}>Wahana sah semua kelompok</p>
            <p className={css.bigRow}><b key={view.done} className={css.big}>{view.done}</b><span className={css.bigOf}>{view.waiting} foto diperiksa</span></p>
            <hr className={css.rule} />
            <p className={css.panelLabel}>Slot dipegang sekarang</p>
            {view.riding.length ? (
              <ul className={css.riding}>
                {view.riding.slice(0, 4).map(ride => <li key={ride.id}><b>{ride.name}</b><span>{ride.people} orang</span></li>)}
              </ul>
            ) : <p className={css.countP}>Belum ada yang memegang slot. {view.rides} wahana siap dinaiki.</p>}
          </div>
        </aside>
        <Photos photos={view.photos} empty="Foto wahana pertama yang sah tampil di sini." />
      </div>
    </TvFrame>
  );
}
