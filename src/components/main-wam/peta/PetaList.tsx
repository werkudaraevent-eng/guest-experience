"use client";

import { MapPin } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Button, EmptyState } from "@/components/main-wam/ui";
import { formatDistance } from "@/lib/main-wam/peta/geo";
import type { PlacedPlace } from "@/lib/main-wam/peta/places";
import type { Venue } from "@/lib/main-wam/tempat";
import { CATEGORY_ICON } from "./icons";
import { OutsideRows } from "./PetaSheets";
import css from "./peta.module.css";

/*
 * The list view of the map: every place of the chosen category, nearest first, with the walking minutes (80 m a minute). It needs
 * no map file, so it works while the map loads, when it fails, and offline. Below it "Di luar peta" (the station) with its Arah.
 */
export function PetaList({ places, venues, online, onPick, onAll }: {
  places: PlacedPlace[];
  venues?: Venue[];
  online: boolean;
  onPick: (id: string) => void;
  /** Offered when the chosen category has no place: go back to "Semua". */
  onAll?: () => void;
}) {
  const t = useT();
  const { lang } = useLang();
  return <div className={css.list}>
    {places.length === 0
      ? <EmptyState icon={MapPin} title={t("peta.empty.title")} action={onAll && <Button variant="tonal" size="m" onClick={onAll}>{t("peta.empty.all")}</Button>}>{t("peta.empty.body")}</EmptyState>
      : <ul className={css.rows} aria-label={t("peta.list.label")}>
        {places.map(place => {
          const Icon = CATEGORY_ICON[place.category];
          return <li key={place.id}>
            <button type="button" className={css.row} onClick={() => onPick(place.id)} aria-haspopup="dialog"
              aria-label={t("peta.list.row", { name: place.name, category: t(`peta.catFull.${place.category}`), distance: formatDistance(lang, place.meters), min: place.minutes })}>
              <span className={css.rowIcon}><Icon aria-hidden /></span>
              <span className={css.rowText}><b>{place.name}</b><small>{t(`peta.catFull.${place.category}`)}</small></span>
              <span className={css.rowEnd}><b>{formatDistance(lang, place.meters)}</b><small>{t("peta.list.walk", { min: place.minutes })}</small></span>
            </button>
          </li>;
        })}
      </ul>}
    <section className={css.outside} aria-label={t("peta.outside.title")}>
      <h2 className={css.outsideTitle}>{t("peta.outside.title")}</h2>
      <p className={css.outsideBody}>{t("peta.outside.body")}</p>
      <OutsideRows online={online} venues={venues} />
    </section>
  </div>;
}
