"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { filmSerif } from "./font";
import css from "./film.module.css";

/** The video leaves its last seconds empty for these lines (Admin WAM 2026 → Kiriman spesial says so too). */
export const CLOSING_SECONDS = 7;

export type FilmClosing = { fullName: string; dateLine: string; place: string; dresscodeHref: string };

/**
 * The Undangan Awarding Night's film (owner, 30 Dec 2026, "Kain yang jadi kota"): the uploaded video over the whole
 * screen with its music, then the person's own name, the time and the place written by the app on its last picture.
 * It stays mounted and hidden, so the tap that opens the envelope can start it with sound (phones refuse sound that no
 * tap asked for). Lewati, a video that cannot play, and Detail undangan all lead to the invitation (`onDone`).
 */
export function InvitationFilm({ src, on, videoRef, muted, onMuted, eager, onBroken, onDone, closing }: {
  src: string; on: boolean; videoRef: React.RefObject<HTMLVideoElement | null>; muted: boolean; onMuted: (muted: boolean) => void;
  /** Fetch it ahead: the envelope is on screen. */
  eager: boolean; onBroken: () => void; onDone: () => void; closing: FilmClosing;
}) {
  const [closed, setClosed] = useState(false);
  const [waiting, setWaiting] = useState(true);
  const dialog = useRef<HTMLDivElement | null>(null);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });

  useEffect(() => {
    if (!on) return;
    dialog.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") done.current(); };
    window.addEventListener("keydown", key);
    return () => { root.style.overflow = before; window.removeEventListener("keydown", key); };
  }, [on]);

  function tick(video: HTMLVideoElement) {
    const left = video.duration - video.currentTime;
    if (Number.isFinite(left)) setClosed(left <= CLOSING_SECONDS);
  }

  return <div ref={dialog} className={`${css.film} ${filmSerif.variable}`} data-on={on || undefined} inert={!on} role={on ? "dialog" : undefined} aria-modal={on || undefined} aria-label={on ? "Video undangan Awarding Night" : undefined} tabIndex={-1}>
    <div className={css.frame}>
      <video ref={videoRef} className={css.video} src={src} playsInline muted={muted} preload={eager ? "auto" : "none"} disablePictureInPicture width={1080} height={1920}
        aria-label="Kota Batu dari kain batik dan songket, para model di catwalk, lalu panggung penghargaan"
        onTimeUpdate={event => tick(event.currentTarget)} onSeeked={event => tick(event.currentTarget)} onEnded={() => setClosed(true)}
        onWaiting={() => setWaiting(true)} onPlaying={() => setWaiting(false)} onError={onBroken} />
      {on && closed && <Closing {...closing} onDone={onDone} />}
    </div>
    {on && waiting && !closed && <p className={css.waiting} role="status">Menyiapkan video</p>}
    {on && <div className={css.bar}>
      <button type="button" className={css.sound} onClick={() => onMuted(!muted)} aria-label={muted ? "Nyalakan suara" : "Matikan suara"}>
        {muted ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
      </button>
      {!closed && <button type="button" className={css.skip} onClick={onDone}>Lewati</button>}
    </div>}
  </div>;
}

function Closing({ fullName, dateLine, place, dresscodeHref, onDone }: FilmClosing & { onDone: () => void }) {
  return <>
    <div className={css.closing}>
      <img className={css.icon} src="/wam/kv/pegasus-putih.webp" width={419} height={477} alt="Werkudara" />
      <p className={css.line}>Dengan hormat, kami mengundang</p>
      <p className={css.name} data-long={fullName.length > 26 ? "2" : fullName.length > 15 ? "1" : undefined}>{fullName}</p>
      <p className={css.line}>Terima kasih atas kerja keras dan<br />semua yang kamu berikan di 2026.</p>
      <span className={css.rule} aria-hidden />
      <p className={css.event}>Awarding Night</p>
      <p className={css.line}>{dateLine}</p>
      {place && <p className={css.line}>{/\bbatu\b/i.test(place) ? place : `${place}, Batu`}</p>}
      <p className={css.line}>Dress code: Wastra Couture</p>
    </div>
    <div className={css.actions}>
      <a className={css.primary} href={dresscodeHref}>Lihat dress code</a>
      <button type="button" className={css.secondary} onClick={onDone}>Detail undangan</button>
    </div>
  </>;
}
