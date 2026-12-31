"use client";

import { Clock, Copy, ExternalLink, Footprints, Hotel, Info, LocateFixed, Lock, Map as MapIcon, MapPin, Phone, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Button, cx, Sheet, useToast } from "@/components/main-wam/ui";
import { directionsUrl, type DirectionsMode } from "@/lib/main-wam/peta/link";
import { formatDistance, type MapCenter } from "@/lib/main-wam/peta/geo";
import { OUTSIDE_PLACES, telHref, type PlacedPlace } from "@/lib/main-wam/peta/places";
import { venueOfPin, type Venue } from "@/lib/main-wam/tempat";
import { VenueCard } from "@/components/main-wam/tempat/VenueCard";
import { CATEGORY_ICON, DirectionsIcon } from "./icons";
import css from "./peta.module.css";

/*
 * The sheets of the map screen (bottom sheets over the map, nothing navigates away): one place (or the hotel), "Di luar peta",
 * and the "Lokasiku" notices. Every sentence is a dictionary text (peta.*); a row that has nothing to say is not drawn (no hours
 * typed: no hours row, never "unknown"), and an ATM never shows a phone (its number was the bank's call centre).
 */

function Fact({ icon: Icon, children, href, label }: { icon: LucideIcon; children: ReactNode; href?: string; label?: string }) {
  return href
    ? <a className={cx(css.fact, css.factLink)} href={href} aria-label={label}><Icon aria-hidden /><span>{children}</span></a>
    : <div className={css.fact}><Icon aria-hidden /><span>{children}</span></div>;
}

/** "Arah": opens Google Maps with the official link (no key). Offline it stays on screen but says why, with a toast. */
export function DirectionsButton({ href, label, online, name, variant = "primary", mode = "walking" }: { href: string; label?: string; online: boolean; name: string; variant?: "primary" | "secondary"; mode?: DirectionsMode }) {
  const t = useT();
  const toast = useToast();
  const text = label ?? t("peta.place.directions");
  if (online) return <Button variant={variant} icon={<DirectionsIcon />} href={href} external block aria-label={t(mode === "driving" ? "peta.outside.directionsTo" : "peta.place.directionsTo", { name })}>{text}</Button>;
  return <Button variant={variant} icon={<DirectionsIcon />} block className={css.offlineAction} aria-disabled="true" onClick={() => toast.show({ text: t("peta.offline.toast"), tone: "plain" })}>{text}</Button>;
}

/* ── one place, or the hotel ─────────────────────────────────────────────────────────────────────── */

export function PlaceSheet({ venue = null, place, hotel, center, open, online, onClose, onShowOnMap }: {
  /** The place is a venue of the agenda: its card on top. */
  venue?: Venue | null;
  place: PlacedPlace | null;
  /** The sheet is the hotel's (the pin in the middle). */
  hotel: boolean;
  center: MapCenter;
  open: boolean;
  online: boolean;
  onClose: () => void;
  /** Offered in the list view: bring the place up on the map. */
  onShowOnMap?: () => void;
}) {
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  // The sheet keeps what it showed while it closes (the place is already null by then).
  const [shown, setShown] = useState<{ place: PlacedPlace | null; hotel: boolean }>({ place, hotel });
  if ((place || hotel) && (shown.place !== place || shown.hotel !== hotel)) setShown({ place, hotel });
  const current = open ? { place, hotel } : shown;

  async function copy(address: string) {
    try {
      await navigator.clipboard.writeText(address);
      toast.show({ text: t("peta.place.copied"), tone: "success" });
    } catch {
      toast.show({ text: t("peta.place.copyFailed"), tone: "error" });
    }
  }

  if (current.hotel) {
    return <Sheet open={open} onClose={onClose} title={center.name} kicker={<span className={css.kicker}><Hotel aria-hidden />{t("peta.hotel.kicker")}</span>}>
      <div className={css.sheetBody}>
        {venue && <VenueCard venue={venue} row={false} />}
        <Fact icon={Info}>{t("peta.hotel.note")}</Fact>
        <div className={css.actions}><DirectionsButton href={directionsUrl(center, "walking")} online={online} name={center.name} /></div>
      </div>
    </Sheet>;
  }
  const item = current.place;
  const Icon = item ? CATEGORY_ICON[item.category] : MapPin;
  return <Sheet open={open && !!item} onClose={onClose} title={item?.name ?? ""} kicker={item && <span className={css.kicker}><Icon aria-hidden />{t(`peta.catFull.${item.category}`)}</span>}>
    {item && <div className={css.sheetBody}>
      {venue && <VenueCard venue={venue} />}
      <Fact icon={Footprints}>{t("peta.place.near", { distance: formatDistance(lang, item.meters), min: item.minutes })}</Fact>
      {item.hours && <Fact icon={Clock}>{item.hours}</Fact>}
      {item.phone && <Fact icon={Phone} href={telHref(item.phone)} label={t("peta.place.call", { phone: item.phone })}>{item.phone}</Fact>}
      {item.note && <Fact icon={Info}>{item.note}</Fact>}
      {item.address && <Fact icon={MapPin}>{item.address}</Fact>}
      <div className={css.actions}>
        <DirectionsButton href={directionsUrl(item, "walking")} online={online} name={item.name} />
        {item.address && <Button variant="secondary" icon={<Copy />} block onClick={() => copy(item.address!)}>{t("peta.place.copy")}</Button>}
      </div>
      {item.mapsUrl && <Button variant="text" size="m" icon={<ExternalLink />} href={item.mapsUrl} external aria-label={t("peta.place.googleMapsOf", { name: item.name })} className={css.textAction}>{t("peta.place.googleMaps")}</Button>}
      {onShowOnMap && <Button variant="tonal" icon={<MapIcon />} block onClick={onShowOnMap}>{t("peta.place.showOnMap")}</Button>}
    </div>}
  </Sheet>;
}

/* ── places beyond the 3 km: not drawn, but they have a row and an "Arah" ────────────────────────── */

export function OutsideRows({ online, venues = [] }: { online: boolean; venues?: Venue[] }) {
  const t = useT();
  return <>
    {OUTSIDE_PLACES.map(place => {
      const venue = venueOfPin(place.id, venues);
      return <div key={place.id} className={css.outsideCard}>
        {venue ? <VenueCard venue={venue} row /> : place.photo && (
          // eslint-disable-next-line @next/next/no-img-element -- static local landmark photo under /wam
          <img src={place.photo} alt={place.name} className={css.outsidePhoto} />
        )}
        <div className={css.outsideRow}>
          <span className={css.outsideText}><b>{place.name}</b><small>{place.address} · {t("peta.outside.far", { km: place.distance })}</small></span>
          <div className={css.outsideAction}><DirectionsButton href={directionsUrl({ lat: place.lat, lng: place.lng }, "driving")} online={online} name={place.name} variant="secondary" mode="driving" label={t("peta.place.directions")} /></div>
        </div>
      </div>;
    })}
  </>;
}

export function OutsideSheet({ open, online, onClose, venues }: { venues?: Venue[]; open: boolean; online: boolean; onClose: () => void }) {
  const t = useT();
  return <Sheet open={open} onClose={onClose} title={t("peta.outside.title")} kicker={<span className={css.kicker}><ExternalLink aria-hidden />{t("peta.outside.title")}</span>} subtitle={t("peta.outside.body")}>
    <div className={css.sheetBody}><OutsideRows online={online} venues={venues} /></div>
  </Sheet>;
}

/* ── "Lokasiku" ──────────────────────────────────────────────────────────────────────────────────── */

export type LocationSheetKind = "ask" | "denied" | "outside" | "failed";

export function LocationSheet({ kind, meters, center, online, onClose, onAllow }: {
  kind: LocationSheetKind | null;
  /** How far the person is from the centre, when they are outside the map. */
  meters?: number;
  center: MapCenter;
  online: boolean;
  onClose: () => void;
  onAllow: () => void;
}) {
  const t = useT();
  const { lang } = useLang();
  const [shown, setShown] = useState<LocationSheetKind>(kind ?? "ask");
  if (kind && kind !== shown) setShown(kind);
  const current = kind ?? shown;
  const kicker = <span className={css.kicker}><LocateFixed aria-hidden />{t("peta.loc.kicker")}</span>;
  const close = <Button variant="text" onClick={onClose} block>{t(current === "ask" ? "peta.loc.later" : "peta.close")}</Button>;

  if (current === "ask") {
    return <Sheet open={!!kind} onClose={onClose} title={t("peta.loc.askTitle")} kicker={kicker}>
      <div className={css.sheetBody}>
        <Fact icon={Lock}>{t("peta.loc.askBody")}</Fact>
        <div className={css.actions}><Button icon={<LocateFixed />} block onClick={onAllow}>{t("peta.loc.allow")}</Button>{close}</div>
      </div>
    </Sheet>;
  }
  if (current === "denied") {
    return <Sheet open={!!kind} onClose={onClose} title={t("peta.loc.deniedTitle")} kicker={kicker}>
      <div className={css.sheetBody}>
        <Fact icon={Info}>{t("peta.loc.deniedBody")}</Fact>
        <div className={css.actions}><Button block onClick={onClose}>{t("peta.loc.understood")}</Button></div>
      </div>
    </Sheet>;
  }
  if (current === "failed") {
    return <Sheet open={!!kind} onClose={onClose} title={t("peta.loc.failedTitle")} kicker={kicker}>
      <div className={css.sheetBody}>
        <Fact icon={Info}>{t("peta.loc.failedBody")}</Fact>
        <div className={css.actions}><Button icon={<LocateFixed />} block onClick={onAllow}>{t("peta.retry")}</Button>{close}</div>
      </div>
    </Sheet>;
  }
  return <Sheet open={!!kind} onClose={onClose} title={t("peta.loc.outsideTitle")} kicker={kicker}>
    <div className={css.sheetBody}>
      <Fact icon={MapPin}>{t("peta.loc.outsideBody", { distance: formatDistance(lang, meters ?? 0) })}</Fact>
      <div className={css.actions}><DirectionsButton href={directionsUrl(center, "driving")} online={online} name={center.name} mode="driving" label={t("peta.loc.toHotel")} />{close}</div>
    </div>
  </Sheet>;
}
