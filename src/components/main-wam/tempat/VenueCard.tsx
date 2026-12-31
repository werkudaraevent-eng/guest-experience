"use client";

import { useState } from "react";
import { ChevronRight, MapPin } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { Button, Sheet } from "@/components/main-wam/ui";
import { DirectionsIcon } from "@/components/main-wam/peta/icons";
import { ZoomView } from "@/components/main-wam/makan/ZoomView";
import { directionsUrl } from "@/lib/main-wam/peta/link";
import { HOTEL_ID } from "@/lib/main-wam/peta/session-place";
import type { Venue, VenuePhoto } from "@/lib/main-wam/tempat";
import css from "./tempat.module.css";

/*
 * Cerita tempat (owner, 31 Dec 2026: "seperti di aplikasi hotel"): a venue's card, and the sheet it opens with the photos
 * (a tap enlarges one), what the place is, why we go there and what a guest needs to know. The card carries a large photo;
 * the hotel, which is the place of half the agenda, gets a row, so its sessions do not all start with the same picture.
 */

export function VenueCard({ venue, row = venue.mapPlaceId === HOTEL_ID }: { venue: Venue; row?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  // A photo that does not arrive (no signal) is left out rather than drawn broken.
  const [lost, setLost] = useState<readonly string[]>([]);
  const lose = (src: string) => setLost(list => list.includes(src) ? list : [...list, src]);
  const photos = venue.photos.filter(photo => !lost.includes(photo.src));
  const cover = photos[0];
  const wide = !row && !!cover;
  return <>
    <button type="button" className={wide ? css.card : css.row} onClick={() => setOpen(true)} aria-haspopup="dialog">
      {cover
        // eslint-disable-next-line @next/next/no-img-element -- a signed R2 address
        ? <img src={cover.src} alt="" width={cover.width} height={cover.height} className={css.cover} onError={() => lose(cover.src)} />
        : <span className={css.noPhoto}><MapPin aria-hidden /></span>}
      <span className={css.text}>
        <b className={css.name}>{venue.name}</b>
        {wide && <span className={css.about}>{venue.about}</span>}
        <span className={css.more}>{t("tempat.open")}{photos.length > 1 && <> · {t("tempat.photos", { n: photos.length })}</>}<ChevronRight aria-hidden /></span>
      </span>
    </button>
    <VenueSheet venue={venue} photos={photos} open={open} onClose={() => setOpen(false)} onLost={lose} />
  </>;
}

function VenueSheet({ venue, photos, open, onClose, onLost }: { venue: Venue; photos: VenuePhoto[]; open: boolean; onClose: () => void; onLost: (src: string) => void }) {
  const t = useT();
  const [zoom, setZoom] = useState<VenuePhoto | null>(null);
  const goal = venue.address ? `${venue.name}, ${venue.address}` : venue.name;
  return <>
    <Sheet open={open} onClose={onClose} title={venue.name} kicker={<span className={css.kicker}>{t("tempat.kicker")}</span>}
      footer={<Button block icon={<DirectionsIcon />} href={directionsUrl({ name: goal }, "driving")} external aria-label={t("tempat.directionsTo", { name: venue.name })}>{t("tempat.directions")}</Button>}>
      {photos.length > 0 && <div>
        <ul className={css.gallery} aria-label={t("tempat.gallery", { name: venue.name })} data-one={photos.length === 1 || undefined}>
          {photos.map((photo, index) => <li key={photo.src} className={css.slide}>
            <button type="button" className={css.photo} onClick={() => setZoom(photo)} aria-label={t("tempat.zoom", { caption: photo.caption })}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a signed R2 address */}
              <img src={photo.src} alt="" width={photo.width} height={photo.height} loading={index > 1 ? "lazy" : undefined} onError={() => onLost(photo.src)} />
            </button>
            <p className={css.caption}>{photo.caption}</p>
            {photo.credit && <p className={css.credit}>{t("tempat.credit", { credit: photo.credit })}</p>}
          </li>)}
        </ul>
        <p className={css.hint}>{t("tempat.zoomHint")}</p>
      </div>}
      <p className={css.body}>{venue.about}</p>
      <section className={css.why}>
        <h3 className={css.head}>{t("tempat.why")}</h3>
        <p className={css.body}>{venue.reason}</p>
      </section>
      {(venue.address || venue.facts.length > 0) && <section>
        <h3 className={css.head}>{t("tempat.facts")}</h3>
        <dl className={css.facts}>
          {venue.address && <div><dt>{t("tempat.address")}</dt><dd>{venue.address}</dd></div>}
          {venue.facts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}
        </dl>
      </section>}
    </Sheet>
    <ZoomView image={zoom && { src: zoom.src, alt: zoom.caption, width: zoom.width, height: zoom.height }} onClose={() => setZoom(null)} />
  </>;
}
