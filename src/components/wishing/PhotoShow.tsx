"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { GoldMark, GoldRule, NightSky } from "./Ornament";
import { SignedPhoto } from "./SignedPhoto";
import { WallScreen } from "./WishingWall";
import type { WishHeading } from "./WishingCorner";
import css from "./wishing.module.css";

/** How long one field photo stays on the wall before the next. */
const PHOTO_MS = 8000;
const clock = (iso: string) => new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(iso)).replace(":", ".");

/**
 * The Wishing Wall before its wishes time (10 Dec 2026): the field photographers' photos one by one, whole and large with the
 * album's small gold signature, the newest first; a small card in the corner says when the wishes light up and how to send one
 * now (they wait for that time). No photo yet: the same invitation, large.
 */
export function PhotoShow({ photos, sign, wishesAt, heading, qr, photoUpload = null, gallery = false }: {
  photos: { id: string; large: string }[]; sign: { title: string; line: string } | null; wishesAt: string | null; heading: WishHeading; qr: string;
  /** The photo album's page (/up/ctl-foto): a second small QR in the card, to send a photo now (11 Dec 2026). */
  photoUpload?: string | null;
  /** A photo album's own screen (11 Dec 2026): no wishes, `qr` is where to send a photo. */
  gallery?: boolean;
}) {
  const upload = useUploadQr(photoUpload);
  const [at, setAt] = useState(0);
  const count = photos.length;
  useEffect(() => {
    if (count < 2) return;
    const timer = window.setInterval(() => setAt(current => (current + 1) % count), PHOTO_MS);
    return () => window.clearInterval(timer);
  }, [count]);
  const shown = count ? photos[at % count] : null;
  const when = wishesAt ? `pukul ${clock(wishesAt)} WIB` : "sebentar lagi";

  if (!shown) return <main className={`${css.wall} ${css.wallEmpty}`}>
    <NightSky />
    <WallScreen />
    <section className={css.invite}>
      <GoldMark className={css.inviteMark} />
      <p className={css.brand}>Werkudara Group</p>
      <h1 className={css.inviteTitle}>{heading.title}</h1>
      {heading.tagline && <p className={`${css.script} ${css.inviteScript}`}>{heading.tagline}</p>}
      <GoldRule className={css.inviteRule} />
      <div className={css.inviteQr}>
        <span className={css.qrFrame}><span className={css.qrCode} dangerouslySetInnerHTML={{ __html: qr }} /></span>
        <div className={css.inviteText}>
          {gallery ? <>
            <p className={css.inviteLead}>Bagikan momenmu malam ini.</p>
            <p className={css.showNote}>Scan dengan kamera HP, lalu unggah fotomu. Fotomu langsung tampil di layar ini.</p>
          </> : <>
            <p className={css.inviteLead}>Wishing Wall menyala {when}.</p>
            <p className={css.showNote}>Scan sekarang dan tulis harapanmu. Harapanmu tampil di layar ini saat Wishing Wall menyala.</p>
          </>}
        </div>
      </div>
    </section>
  </main>;

  return <main className={css.show}>
    <WallScreen />
    <div className={css.showStage}>
      {photos.map((photo, index) => index === at % count || index === (at + 1) % count
        ? <div key={photo.id} className={css.showSlide} data-on={index === at % count || undefined} aria-hidden={index !== at % count || undefined}>
          {sign ? <SignedPhoto src={photo.large} sign={sign} fill /> : <SignedPhoto src={photo.large} sign={{ title: heading.title, line: heading.tagline }} fill />}
        </div>
        : null)}
    </div>
    {gallery ? <aside className={css.showCard} data-gallery>
      <span className={css.qrFrame}><span className={css.qrCode} dangerouslySetInnerHTML={{ __html: qr }} /></span>
      <span className={css.showCardText}>
        <span className={css.brand}>Foto acara</span>
        <span className={css.showCardWhen}>Upload di sini</span>
        <span className={css.showCardHint}>Langsung tampil di layar</span>
      </span>
    </aside> : <aside className={css.showCard}>
      <span className={css.qrFrame}><span className={css.qrCode} dangerouslySetInnerHTML={{ __html: qr }} /></span>
      <span className={css.showCardText}>
        <span className={css.brand}>Wishing Wall</span>
        <span className={css.showCardWhen}>Menyala {when}</span>
        <span className={css.showCardHint}>Scan dan tulis harapanmu</span>
      </span>
      {upload && <>
        <span className={css.showCardRule} aria-hidden />
        <span className={css.qrFrame}><span className={css.qrCode} dangerouslySetInnerHTML={{ __html: upload }} /></span>
        <span className={css.showCardText}>
          <span className={css.brand}>Foto acara</span>
          <span className={css.showCardWhen}>Unggah fotomu</span>
          <span className={css.showCardHint}>Langsung tampil di layar</span>
        </span>
      </>}
    </aside>}
  </main>;
}

/** The QR of a page on this site, drawn on the screen once it is open (null: none). */
function useUploadQr(path: string | null): string | null {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    let live = true;
    void QRCode.toString(new URL(path, window.location.origin).toString(), { type: "svg", margin: 0, color: { dark: "#2a0710", light: "#00000000" } })
      .then(code => { if (live) setSvg(code); }).catch(() => undefined);
    return () => { live = false; };
  }, [path]);
  return path ? svg : null;
}
