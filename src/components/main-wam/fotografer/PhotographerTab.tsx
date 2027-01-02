"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Download, Hourglass, Images, WifiOff } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Banner, Button, ChipRow, EmptyState, PhotoFill, Skeleton } from "@/components/main-wam/ui";
import { PhotoViewerSheet } from "@/components/main-wam/momen/PhotoViewer";
import { useDownloadHost, type DownloadHost } from "@/components/main-wam/unduh/DownloadSheet";
import { loadAllIds } from "@/components/main-wam/unduh/idList";
import { albumIds, demoList, photographerItem } from "@/components/main-wam/unduh/photoItems";
import { SelectLayer } from "@/components/main-wam/unduh/SelectLayer";
import { SelectTile } from "@/components/main-wam/unduh/SelectTile";
import type { DownloadDemo } from "@/components/main-wam/unduh/types";
import { useSelection } from "@/components/main-wam/unduh/useSelection";
import select from "@/components/main-wam/unduh/unduh.module.css";
import { praWamRequest } from "@/components/pra-wam/api";
import { albumCredits, albumKindOf, albumPlaces, albumTitle, ALL_ALBUMS, dayHeading, sourceOf, type AlbumPlace, type PhotoSource } from "@/lib/main-wam/fotografer/album";
import type { AlbumSummary, AlbumsAnswer, PhotographerPhotoItem, PhotoPage } from "@/lib/main-wam/fotografer/types";
import { clock, shortDate } from "@/lib/main-wam/i18n";
import { wibDate, wibTime } from "@/lib/main-wam/rundown";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { markPhotographerSeen } from "./PhotographerNewsLine";
import css from "./photographer-tab.module.css";
import grid from "@/components/main-wam/momen/gallery.module.css";

/*
 * Galeri, tabs "Fotografer" (`?tab=fotografer`) and "Tim WAM" (`?tab=tim`): the photos of the event's photographers, and those of Panitia WAM
 * and the interns, apart (owner, 2 Jan 2027; keputusan 43). The two tabs are this one screen with another `source`. Photos show at once,
 * newest first under a heading for each day; the row above them picks a session, a day or Umum without leaving the tab, so there is one
 * way back only (pemilik, 27 Des 2026). Everyone's albums of one session are one place. Sixty photos at a time, more as you scroll
 * ("Muat lagi" stays as the button). A tap opens the same viewer as Fotoku, with Simpan foto saving the 2560 px file.
 */

/** Previews and tests: no requests; `albums` and `pages` stand in for the server, `status` forces a state. */
export type PhotographerDemo = {
  status?: "memuat" | "offline" | "menunggu" | "ok";
  albums?: AlbumSummary[];
  /** Photos by album id (the first page; `next` makes "Muat lagi" appear). */
  pages?: Record<string, { items: PhotographerPhotoItem[]; next?: string | null; total?: number }>;
  /** The album the tab opens on. */
  open?: string;
};

type AlbumsState = { status: "memuat" | "ok" | "offline" | "menunggu"; albums: AlbumSummary[] };
type PageState = { items: PhotographerPhotoItem[]; next: string | null; total: number | null; status: "memuat" | "ok" | "offline" | "gagal-lagi" };

const tone = (id: string) => ((parseInt(id.replace(/[^0-9a-f]/gi, "").slice(-4) || "0", 16) % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;

/** The albums as one row to slide sideways: Semua first, then a session, day or Umum each, with a small cover and its day. */
function AlbumStrip({ places, total, value, onPick }: { places: AlbumPlace[]; total: number; value: string; onPick: (id: string) => void }) {
  const t = useT();
  const { lang } = useLang();
  const current = useRef<HTMLButtonElement>(null);
  // An album opened from the address, or one half off the edge: the whole of it comes into view.
  useEffect(() => { current.current?.scrollIntoView?.({ inline: "center", block: "nearest" }); }, [value]);
  const chip = (id: string, title: string, sub: string, cover: ReactNode) => <button key={id} ref={value === id ? current : undefined} type="button" className={css.place} aria-pressed={value === id} onClick={() => onPick(id)}>
    <span className={css.cover} aria-hidden>{cover}</span>
    <span className={css.placeText}><span className={css.placeTitle}>{title}</span><span className={css.placeSub}>{sub}</span></span>
  </button>;
  return <ChipRow scroll label={t("fotografer.gal.list")} className={css.strip}>
    {chip(ALL_ALBUMS, t("fotografer.gal.all"), t("fotografer.gal.photosN", { n: total }), <Images />)}
    {places.map(place => chip(place.id, albumTitle(place, lang), [place.day ? shortDate(lang, place.day) : null, t("fotografer.gal.photosN", { n: place.photos })].filter(Boolean).join(" · "),
      // eslint-disable-next-line @next/next/no-img-element -- short-lived storage addresses from the server
      place.cover && <img src={place.cover} alt="" loading="lazy" decoding="async" />))}
  </ChipRow>;
}

const TilesSkeleton = () => <ul className={grid.grid} aria-hidden>{Array.from({ length: 12 }, (_, index) => <li key={index}><Skeleton shape="block" className={css.tileSkeleton} /></li>)}</ul>;
function TabSkeleton() {
  return <div className={css.open} aria-hidden data-testid="photographers-skeleton">
    <div className={css.stripSkeleton}>{[0, 1, 2].map(item => <Skeleton key={item} shape="block" className={css.placeSkeleton} />)}</div>
    <TilesSkeleton />
  </div>;
}

/** The demo's photos of these albums as one list, like the server's. */
function demoPage(demo: PhotographerDemo, albumIds: string[]): PageState {
  const list = albumIds.map(id => demo.pages?.[id]).filter(page => !!page);
  return {
    items: list.flatMap(page => page.items).sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt)),
    next: list.find(page => page.next)?.next ?? null, total: list.reduce((sum, page) => sum + (page.total ?? page.items.length), 0), status: "ok",
  };
}

/** The tab's own words, by whose photos it shows. */
const WORDS = {
  fotografer: { tab: "fotografer.gal.tab", empty: "fotografer.gal.empty", emptyBody: "fotografer.gal.emptyBody" },
  tim: { tab: "fotografer.gal.tabTeam", empty: "fotografer.gal.emptyTeam", emptyBody: "fotografer.gal.emptyTeamBody" },
} as const;

/** The photos of every album (`place` null, under a heading for each day) or of one place: a grid of three, paged; a tap opens the viewer. */
function AlbumGrid({ source, place, names, photos, albumIds: inside, demo, download, host }: { source: PhotoSource; place: AlbumPlace | null; names: string[]; photos: number; albumIds: string[]; demo?: PhotographerDemo; download?: DownloadDemo; host: DownloadHost }) {
  const t = useT();
  const { lang } = useLang();
  const id = place?.id ?? source;
  const words = WORDS[source];
  const [page, setPage] = useState<PageState>(() => demo ? demoPage(demo, inside) : { items: [], next: null, total: null, status: "memuat" });
  const [open, setOpen] = useState<PhotographerPhotoItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const picked = useSelection();

  const applyPage = useCallback((cursor: string | null, data: PhotoPage) => {
    setFailed(false);
    // All of the photographers' photos, newest first: Momen's line about new ones has done its work.
    if (id === "fotografer" && data.readAt) markPhotographerSeen(data.readAt);
    setPage(current => ({
      items: cursor ? [...current.items, ...data.items.filter(item => !current.items.some(other => other.id === item.id))] : data.items,
      next: data.next, total: cursor ? current.total : data.total ?? data.items.length, status: "ok",
    }));
  }, [id]);
  const load = useCallback((cursor: string | null) => {
    if (demo) return;
    setBusy(true);
    praWamRequest<PhotoPage>(mainWamApi.photographerAlbum(id, cursor ?? undefined))
      .then(({ data }) => applyPage(cursor, data))
      .catch(() => { setFailed(true); setPage(current => (cursor ? current : { ...current, status: "offline" })); })
      .finally(() => setBusy(false));
  }, [id, demo, applyPage]);
  // The first page, as soon as the album opens (nothing is set before the answer: the page starts as "memuat").
  useEffect(() => {
    if (demo) return;
    let live = true;
    praWamRequest<PhotoPage>(mainWamApi.photographerAlbum(id))
      .then(({ data }) => { if (live) applyPage(null, data); })
      .catch(() => { if (live) { setFailed(true); setPage(current => ({ ...current, status: "offline" })); } });
    return () => { live = false; };
  }, [id, demo, applyPage]);

  // The next page comes by itself when the end of the grid is near; "Muat lagi" is the button for the same.
  useEffect(() => {
    const element = sentinel.current;
    if (!element || !page.next || busy || failed || demo || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) load(page.next); }, { rootMargin: "400px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [page.next, busy, failed, demo, load]);

  const time = (item: PhotographerPhotoItem) => clock(lang, wibTime(item.takenAt));
  const count = page.total ?? photos;
  const title = place ? albumTitle(place, lang) : t(words.tab);
  const shown = useMemo(() => page.items.map(photographerItem), [page.items]);
  const days = useMemo(() => {
    if (place) return [{ day: null, from: 0, items: page.items }];
    const out: { day: string; from: number; items: PhotographerPhotoItem[] }[] = [];
    page.items.forEach((item, index) => {
      const day = wibDate(item.takenAt);
      if (out.at(-1)?.day === day) out.at(-1)!.items.push(item); else out.push({ day, from: index, items: [item] });
    });
    return out;
  }, [place, page.items]);
  /** Who took a photo; the team under its name in the reader's language. */
  const whoOf = (item: PhotographerPhotoItem) => (source === "tim" ? t(words.tab) : item.photographer.name);
  // A file is named for its photographer too when there is only one.
  const zipLabel = [title, place && names.length === 1 && source !== "tim" ? page.items[0]?.photographer.name : null].filter(Boolean).join(" ");
  const loadAll = useCallback((signal: AbortSignal) => (demo ? demoList(download, "album", shown, id) : loadAllIds(albumIds(id), signal)), [demo, download, id, shown]);
  return <div className={css.open}>
    <div className={select.head}>
      <p className={css.by}>{source === "tim" ? t("fotografer.gal.byTeam") : t("fotografer.gal.by", { names: names.join(", ") })}</p>
      {!picked.active && page.status === "ok" && count > 0 && <Button variant="tonal" size="m" icon={Download} className={select.all} onClick={() => host.start({ label: zipLabel, load: loadAll })}>{t("unduh.all", { n: count })}</Button>}
    </div>
    {page.status === "memuat" && <TilesSkeleton />}
    {page.status === "offline" && <Banner tone="offline" title={t("fotografer.gal.offlineTitle")} action={{ label: t("shell.retry"), onClick: () => { setPage(current => ({ ...current, status: "memuat" })); load(null); } }}>{t("fotografer.gal.offlineBody")}</Banner>}
    {page.status === "ok" && !page.items.length && <EmptyState icon={Images} title={t(words.empty)} size="s">{t(words.emptyBody)}</EmptyState>}
    {page.status === "ok" && days.map(group => <section key={group.day ?? "album"} className={css.day}>
      {group.day && <h2 className={css.dayHeading}>{dayHeading(group.day, lang)}</h2>}
      <ul className={grid.grid} aria-label={group.day ? t("fotografer.gal.gridDay", { day: dayHeading(group.day, lang) }) : t("fotografer.gal.grid", { title })}>
        {group.items.map((item, index) => {
          const own = shown[group.from + index];
          return <li key={item.id}>
            <SelectTile className={grid.tile} label={t("fotografer.gal.photoAlt", { name: whoOf(item), time: time(item) })} selecting={picked.active} selected={picked.has(item.id)}
              onOpen={() => setOpen(item)} onToggle={shift => (shift ? picked.range(shown, own) : picked.toggle(own))} onEnter={() => picked.enter(own)}>
              <PhotoFill tone={tone(item.id)} className={grid.fill} />
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived storage addresses from the server */}
              {item.urls.tile && <img className={grid.img} src={item.urls.tile} alt="" loading="lazy" decoding="async" onError={event => { const image = event.currentTarget; if (item.urls.medium && image.src !== item.urls.medium) image.src = item.urls.medium; }} />}
            </SelectTile>
          </li>;
        })}
      </ul>
    </section>)}
    {page.status === "ok" && page.next && <div className={grid.more} ref={sentinel}>
      {failed && <p className={grid.failed} role="alert">{t("momen.gal.loadFailed")}</p>}
      <Button variant="text" loading={busy} loadingLabel={t("momen.loadingShort")} onClick={() => load(page.next)}>{failed ? t("shell.retry") : t("momen.gal.loadMore")}</Button>
    </div>}
    {page.status === "ok" && <SelectLayer select={picked} shown={shown} host={host} scope={{ allKey: place ? "unduh.menu.allAlbum" : "unduh.menu.allEvent", total: count, loadAll, zipLabel }} />}
    <PhotoViewerSheet open={!!open} onClose={() => setOpen(null)}
      target={open ? {
        id: open.id, source: { view: open.urls.view, download: open.urls.download, name: open.fileName }, aspect: open.width / open.height,
        detail: { id: open.id, owner: { name: [whoOf(open), open.photographer.label].filter(Boolean).join(" · ") }, mine: false, sessionTitle: albumTitle({ kind: albumKindOf(open.album.key), title: open.album.title }, lang), takenAt: open.takenAt },
      } : null} />
  </div>;
}

export function PhotographerTab({ source = "fotografer", demo, initialAlbum, download }: { /** Whose photos. */ source?: PhotoSource; demo?: PhotographerDemo; /** ?album=<id> in the address. */ initialAlbum?: string | null; /** Previews and tests: a fake fetch and a sample list for "select all". */ download?: DownloadDemo }) {
  const t = useT();
  const host = useDownloadHost(download);
  const [state, setState] = useState<AlbumsState>(() => demo ? { status: demo.status ?? "ok", albums: demo.albums ?? [] } : { status: "memuat", albums: [] });
  const [albumId, setAlbumId] = useState<string | null>(demo?.open ?? initialAlbum ?? null);

  const applyAlbums = useCallback((data: AlbumsAnswer) => setState({ status: data.migrated ? "ok" : "menunggu", albums: data.albums }), []);
  const load = useCallback(() => {
    if (demo) return;
    setState(current => ({ ...current, status: "memuat" }));
    praWamRequest<AlbumsAnswer>(mainWamApi.photographerAlbums).then(({ data }) => applyAlbums(data)).catch(() => setState(current => ({ ...current, status: "offline" })));
  }, [demo, applyAlbums]);
  useEffect(() => {
    if (demo) return;
    let live = true;
    praWamRequest<AlbumsAnswer>(mainWamApi.photographerAlbums).then(({ data }) => { if (live) applyAlbums(data); }).catch(() => { if (live) setState(current => ({ ...current, status: "offline" })); });
    return () => { live = false; };
  }, [demo, applyAlbums]);

  function pick(id: string) {
    const album = id === ALL_ALBUMS ? null : id;
    setAlbumId(album);
    // In the address (Back, a shared link), without a navigation.
    if (!demo) window.history.replaceState(window.history.state, "", mainWamPath.gallery(source, album ?? undefined));
  }

  const { status } = state;
  const albums = useMemo(() => state.albums.filter(album => sourceOf(album.photographer.id) === source), [state.albums, source]);
  const places = useMemo(() => albumPlaces(albums), [albums]);
  if (status === "memuat") return <TabSkeleton />;
  if (status === "menunggu") return <EmptyState icon={Hourglass} title={t("peserta.waiting.title")}>{t("fotografer.gal.waiting")}</EmptyState>;
  if (status === "offline") return <Banner tone="offline" icon={WifiOff} title={t("fotografer.gal.offlineTitle")} action={{ label: t("shell.retry"), onClick: () => load() }}>{t("fotografer.gal.offlineBody")}</Banner>;
  if (!albums.length) return <EmptyState icon={Images} title={t(WORDS[source].empty)}>{t(WORDS[source].emptyBody)}</EmptyState>;
  // An album in the address is its place's; one that is gone (hidden since) falls back to Semua.
  const place = places.find(item => albumId !== null && item.albumIds.includes(albumId)) ?? null;
  const value = place?.id ?? ALL_ALBUMS;
  const total = places.reduce((sum, item) => sum + item.photos, 0);
  return <div className={css.open}>
    <AlbumStrip places={places} total={total} value={value} onPick={pick} />
    <AlbumGrid key={value} source={source} place={place} names={place?.names ?? albumCredits(albums)} photos={place?.photos ?? total} albumIds={place?.albumIds ?? albums.map(album => album.id)} demo={demo} download={download} host={host} />
    {host.node}
  </div>;
}
