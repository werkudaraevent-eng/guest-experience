"use client";

import { useState } from "react";
import { useT } from "@/components/main-wam/i18n";
import { ZoomView } from "@/components/main-wam/makan/ZoomView";
import type { VenuePhoto } from "@/lib/main-wam/tempat";
import css from "./tempat.module.css";

/** Photos to swipe, each with its caption and credit; a tap enlarges one. In a venue's sheet, and with `page` on the hotel's page (`hint` says once there that a tap enlarges). Nothing without photos. */
export function VenueGallery({ name, photos, onLost, page = false, hint = true }: { name: string; photos: VenuePhoto[]; onLost: (src: string) => void; page?: boolean; hint?: boolean }) {
  const t = useT();
  const [zoom, setZoom] = useState<VenuePhoto | null>(null);
  if (photos.length === 0) return null;
  return <div className={css.galleryBox} data-page={page || undefined}>
    <ul className={css.gallery} aria-label={t("tempat.gallery", { name })} data-one={photos.length === 1 || undefined}>
      {photos.map((photo, index) => <li key={photo.src} className={css.slide}>
        <button type="button" className={css.photo} onClick={() => setZoom(photo)} aria-label={t("tempat.zoom", { caption: photo.caption })}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a signed R2 address */}
          <img src={photo.src} alt="" width={photo.width} height={photo.height} loading={index > 1 ? "lazy" : undefined} onError={() => onLost(photo.src)} />
        </button>
        <p className={css.caption}>{photo.caption}</p>
        {photo.credit && <p className={css.credit}>{t("tempat.credit", { credit: photo.credit })}</p>}
      </li>)}
    </ul>
    {hint && <p className={css.hint}>{t("tempat.zoomHint")}</p>}
    <ZoomView image={zoom && { src: zoom.src, alt: zoom.caption, width: zoom.width, height: zoom.height }} onClose={() => setZoom(null)} />
  </div>;
}
