"use client";

import { CloudSun, List, Map as MapIcon, MapPin } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useT } from "@/components/main-wam/i18n";
import { useOnline } from "@/components/main-wam/modul/useOnline";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, ChipRow, FilterChip, Segmented } from "@/components/main-wam/ui";
import type { MapCenter } from "@/lib/main-wam/peta/geo";
import { categoryCounts, filterPlaces, OUTSIDE_PLACES, PETA_CATEGORIES, type PetaFilter, type PlacedPlace } from "@/lib/main-wam/peta/places";
import { HOTEL_ID } from "@/lib/main-wam/peta/session-place";
import { CATEGORY_ICON } from "./icons";
import { PetaList } from "./PetaList";
import { PetaMap, type PetaMapHandle } from "./PetaMap";
import { venueOfPin, type Venue } from "@/lib/main-wam/tempat";
import { LocationSheet, OutsideSheet, PlaceSheet, type LocationSheetKind } from "./PetaSheets";
import { MapFailed, MapSkeleton } from "./PetaStates";
import { useBase, type BaseState } from "./useBase";
import { locationPermission, useLocation, type LocationState } from "./useLocation";
import css from "./peta.module.css";

/*
 * Sekitar hotel (KONTRAK 47): the screen of the map. Peta | Daftar, the category chips with their counts, the map (or the list), and
 * the sheets over it: one place, "Di luar peta", "Lokasiku". The places come from the server already filtered (active, inside 3 km,
 * what a participant may read); the base map file loads here, when the screen opens. Nothing is stored or sent from here.
 * `force` is for the preview page only: it sets a state (loading, failed, offline, a sheet open, a position) that is hard to reach by hand.
 */

export type PetaForce = {
  view?: "peta" | "daftar";
  filter?: PetaFilter;
  base?: BaseState;
  offline?: boolean;
  /** A place id or "hotel": its sheet is open. */
  sheet?: string | null;
  outside?: boolean;
  location?: LocationState;
  locationSheet?: LocationSheetKind | null;
};

type View = "peta" | "daftar";

export function PetaScreen({ center, places, venues = [], initialPlace = null, force, weather = null }: {
  center: MapCenter;
  /** Kondisi Batu now (the same read as its page); none: the card says only where the forecast is. */
  weather?: { temp: number; condition: string; low: number; high: number } | null;
  places: PlacedPlace[];
  /** Cerita tempat: a pin that is a venue of the agenda shows its card. */
  venues?: Venue[];
  /** A place id or "hotel" to open on arrival (Detail sesi's "Lihat di peta"). A name that is not a place opens nothing. */
  initialPlace?: string | null;
  force?: PetaForce;
}) {
  const t = useT();
  const liveOnline = useOnline();
  const online = force?.offline === undefined ? liveOnline : !force.offline;

  const arrival = initialPlace && (initialPlace === HOTEL_ID || places.some(place => place.id === initialPlace)) ? initialPlace : null;
  const [mode, setMode] = useState<View>(force?.view ?? "peta");
  const [filter, setFilter] = useState<PetaFilter>(force?.filter ?? "semua");
  const [selected, setSelected] = useState<string | null>(force?.sheet ?? arrival);
  const [sheetOpen, setSheetOpen] = useState(!!(force?.sheet ?? arrival));
  const [outsideOpen, setOutsideOpen] = useState(force?.outside ?? false);
  const [locationSheet, setLocationSheet] = useState<LocationSheetKind | null>(force?.locationSheet ?? null);

  const base = useBase(force?.base);
  const mapRef = useRef<PetaMapHandle>(null);
  /* The first answer to a request the person made: look at their position, or say why there is none. (Not for a preview's own forced state.) */
  const location = useLocation(center, force?.location, next => {
    if (next.kind === "active") mapRef.current?.focus(next.point, 2.5);
    else if (next.kind === "outside" || next.kind === "denied" || next.kind === "failed") setLocationSheet(next.kind);
  });

  const counts = useMemo(() => categoryCounts(places), [places]);
  const visible = useMemo(() => filterPlaces(places, filter), [places, filter]);
  const chosen = selected && selected !== HOTEL_ID ? places.find(place => place.id === selected) ?? null : null;

  const state = location.state;
  const user = useMemo(() => (state.kind === "active" ? { point: state.point, accuracy: state.accuracy } : null), [state]);

  async function onLocation() {
    if (state.kind === "finding") return;
    if (state.kind === "active") { mapRef.current?.focus(state.point, 2.5); return; }
    if (state.kind === "outside" || state.kind === "denied" || state.kind === "failed") { setLocationSheet(state.kind); return; }
    const permission = await locationPermission();
    if (permission === "granted") location.allow();
    else if (permission === "denied") { location.markDenied(); setLocationSheet("denied"); }
    else setLocationSheet("ask");
  }

  const pick = (id: string) => { setSelected(id); setSheetOpen(true); };
  const changeMode = (next: View) => { setMode(next); setSelected(null); setSheetOpen(false); };

  const chips: { key: PetaFilter; label: string; icon?: (typeof CATEGORY_ICON)[keyof typeof CATEGORY_ICON] }[] = [
    { key: "semua", label: t("peta.cat.semua") },
    ...PETA_CATEGORIES.map(key => ({ key, label: t(`peta.cat.${key}`), icon: CATEGORY_ICON[key] })),
  ];

  const mapArea = base.state.status === "memuat" ? <MapSkeleton />
    : base.state.status === "gagal" ? <MapFailed onList={() => changeMode("daftar")} onRetry={base.retry} />
    : <div className={css.mapWrap}>
      <PetaMap ref={mapRef} base={base.state.base} center={center} places={visible} selected={selected} user={user} location={state.kind}
        outsideCount={OUTSIDE_PLACES.length} onSelect={pick} onLocation={onLocation} onOutside={() => setOutsideOpen(true)} />
      {visible.length === 0 && <div className={css.emptyNotice} role="status">
        <MapPin aria-hidden />
        <span className={css.emptyText}><b>{t("peta.empty.title")}</b><span>{t("peta.empty.body")}</span></span>
        <Button variant="tonal" size="m" onClick={() => setFilter("semua")}>{t("peta.empty.all")}</Button>
      </div>}
    </div>;

  return <ScreenContent><div className={css.screen}>
    <Banner tone="info" icon={<CloudSun />} title={weather ? `Batu sekarang ${weather.temp}°C, ${weather.condition.toLowerCase()}` : "Cuaca Batu"} href="/wam2026/kondisi-batu">
      {weather ? `Hari ini ${weather.low} sampai ${weather.high}°C · Ketuk untuk prakiraan per jam` : "Ketuk untuk prakiraan per jam"}
    </Banner>
    <Segmented<View> label={t("peta.view")} value={mode} onChange={changeMode}
      options={[{ value: "peta", label: t("peta.view.map"), icon: MapIcon }, { value: "daftar", label: t("peta.view.list"), icon: List }]} />
    <ChipRow scroll label={t("peta.chips")}>
      {chips.map(chip => <FilterChip key={chip.key} selected={filter === chip.key} icon={chip.icon} onClick={() => setFilter(chip.key)}
        aria-label={t("peta.chipCount", { name: chip.label, n: counts[chip.key] })}>
        {chip.label}<b className={css.count}>{counts[chip.key]}</b>
      </FilterChip>)}
    </ChipRow>
    {!online && <Banner tone="offline">{t("peta.offline")}</Banner>}
    {mode === "peta" ? mapArea : <>
      {base.state.status === "gagal" && <Banner tone="error" action={{ label: t("peta.retry"), onClick: base.retry }}>{t("peta.failed.banner")}</Banner>}
      <PetaList places={visible} venues={venues} online={online} onPick={pick} onAll={filter === "semua" ? undefined : () => setFilter("semua")} />
    </>}

    <PlaceSheet venue={venueOfPin(selected, venues)} place={chosen} hotel={selected === HOTEL_ID} center={center} open={sheetOpen} online={online} onClose={() => setSheetOpen(false)}
      onShowOnMap={mode === "daftar" && chosen ? () => { setSheetOpen(false); setMode("peta"); } : undefined} />
    <OutsideSheet venues={venues} open={outsideOpen} online={online} onClose={() => setOutsideOpen(false)} />
    <LocationSheet kind={locationSheet} meters={state.kind === "outside" ? state.meters : undefined} center={center} online={online}
      onClose={() => setLocationSheet(null)} onAllow={() => { setLocationSheet(null); location.allow(); }} />
  </div></ScreenContent>;
}
