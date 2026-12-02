"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, Download, Hourglass, Images, WifiOff } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Banner, Button, EmptyState, IconButton, PhotoFill, Pressable, Skeleton } from "@/components/main-wam/ui";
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
import { albumTitle, dayHeading, groupAlbums } from "@/lib/main-wam/fotografer/album";
import type { AlbumSummary, AlbumsAnswer, PhotographerPhotoItem, PhotoPage } from "@/lib/main-wam/fotografer/types";
import { clock, shortDate } from "@/lib/main-wam/i18n";
import { wibTime } from "@/lib/main-wam/rundown";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import css from "./photographer-tab.module.css";
import grid from "@/components/main-wam/momen/gallery.module.css";

/*
 * Galeri, tab "Fotografer" (keputusan 43): the albums photographers from outside uploaded, grouped by day (newest first) and, inside a
 * day, by session. Choose one album and its photos fill a grid of three (the small copies), sixty at a time, more as you scroll
 * ("Muat lagi" stays as the button). A tap opens the same viewer as Fotoku, with Simpan foto saving the 2560 px file. The items are
 * generic (id, the three addresses, the capture time, album, photographer) so a later "Simpan banyak" only needs to add a selection.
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

/** An album's rows: a small cover, its title, who took them and how many. */
function AlbumRows({ albums, onOpen, onDownload }: { albums: AlbumSummary[]; onOpen: (album: AlbumSummary) => void; onDownload: (album: AlbumSummary) => void }) {
  const t = useT();
  const { lang } = useLang();
  return <div className={css.days}>
    {groupAlbums(albums).map(group => <section key={group.day ?? "umum"} className={css.day} aria-label={dayHeading(group.day, lang)}>
      <h2 className={css.dayHeading}>{dayHeading(group.day, lang)}</h2>
      <ul className={css.albums} aria-label={t("fotografer.gal.list")}>
        {group.albums.map(album => <li key={album.id} className={css.albumRow}>
          <Pressable className={css.album} onClick={() => onOpen(album)} aria-label={t("fotografer.gal.openAlbum", { title: albumTitle(album, lang), name: album.photographer.name, n: album.photos })}>
            <span className={css.cover} aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived storage addresses from the server */}
              {album.cover && <img src={album.cover} alt="" loading="lazy" decoding="async" />}
            </span>
            <span className={css.albumText}>
              <span className={css.albumTitle}>{albumTitle(album, lang)}</span>
              <span className={css.albumSub}>{[album.photographer.name, album.photographer.label].filter(Boolean).join(" · ")}</span>
              <span className={css.albumCount}>{t("fotografer.gal.photosN", { n: album.photos })}</span>
            </span>
          </Pressable>
          <IconButton icon={Download} className={css.albumDownload} label={t("unduh.allAria", { title: albumTitle(album, lang), n: album.photos })} title={t("unduh.all", { n: album.photos })} onClick={() => onDownload(album)} />
        </li>)}
      </ul>
    </section>)}
  </div>;
}

function AlbumsSkeleton() {
  return <div className={css.days} aria-hidden data-testid="photographers-skeleton">
    {[0, 1].map(day => <section key={day} className={css.day}>
      <Skeleton width={96} height={16} />
      <ul className={css.albums}>{[0, 1, 2].map(row => <li key={row}><div className={css.album}><Skeleton shape="block" className={css.coverSkeleton} /><span className={css.albumText}><Skeleton width="60%" height={16} /><Skeleton width="40%" height={14} /></span></div></li>)}</ul>
    </section>)}
  </div>;
}

/** One album's photos: a grid of three, paged; a tap opens the viewer. */
function AlbumGrid({ album, demo, download, host, onBack }: { album: AlbumSummary; demo?: PhotographerDemo; download?: DownloadDemo; host: DownloadHost; onBack: () => void }) {
  const t = useT();
  const { lang } = useLang();
  const first = demo?.pages?.[album.id];
  const [page, setPage] = useState<PageState>(() => first ? { items: first.items, next: first.next ?? null, total: first.total ?? first.items.length, status: "ok" } : { items: [], next: null, total: null, status: demo ? "ok" : "memuat" });
  const [open, setOpen] = useState<PhotographerPhotoItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const picked = useSelection();

  const applyPage = useCallback((cursor: string | null, data: PhotoPage) => {
    setFailed(false);
    setPage(current => ({
      items: cursor ? [...current.items, ...data.items.filter(item => !current.items.some(other => other.id === item.id))] : data.items,
      next: data.next, total: cursor ? current.total : data.total ?? data.items.length, status: "ok",
    }));
  }, []);
  const load = useCallback((cursor: string | null) => {
    if (demo) return;
    setBusy(true);
    praWamRequest<PhotoPage>(mainWamApi.photographerAlbum(album.id, cursor ?? undefined))
      .then(({ data }) => applyPage(cursor, data))
      .catch(() => { setFailed(true); setPage(current => (cursor ? current : { ...current, status: "offline" })); })
      .finally(() => setBusy(false));
  }, [album.id, demo, applyPage]);
  // The first page, as soon as the album opens (nothing is set before the answer: the page starts as "memuat").
  useEffect(() => {
    if (demo) return;
    let live = true;
    praWamRequest<PhotoPage>(mainWamApi.photographerAlbum(album.id))
      .then(({ data }) => { if (live) applyPage(null, data); })
      .catch(() => { if (live) { setFailed(true); setPage(current => ({ ...current, status: "offline" })); } });
    return () => { live = false; };
  }, [album.id, demo, applyPage]);

  // The next page comes by itself when the end of the grid is near; "Muat lagi" is the button for the same.
  useEffect(() => {
    const element = sentinel.current;
    if (!element || !page.next || busy || failed || demo || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) load(page.next); }, { rootMargin: "400px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, [page.next, busy, failed, demo, load]);

  const who = [album.photographer.name, album.photographer.label].filter(Boolean).join(" · ");
  const time = (item: PhotographerPhotoItem) => clock(lang, wibTime(item.takenAt));
  const count = page.total ?? album.photos;
  const shown = useMemo(() => page.items.map(photographerItem), [page.items]);
  const zipLabel = [albumTitle(album, lang), album.photographer.name].join(" ");
  const loadAll = useCallback((signal: AbortSignal) => (demo ? demoList(download, "album", shown, album.id) : loadAllIds(albumIds(album.id), signal)), [demo, download, album.id, shown]);
  return <div className={css.open}>
    <button type="button" className={css.back} onClick={onBack}><ChevronLeft aria-hidden />{t("fotografer.gal.back")}</button>
    <div className={css.openHead}>
      <h2 className={css.openTitle}>{albumTitle(album, lang)}</h2>
      <p className={css.openSub}>{[album.day ? shortDate(lang, album.day) : null, who].filter(Boolean).join(" · ")}</p>
      <div className={select.head}>
        <p className={css.openCount}>{t("fotografer.gal.photosN", { n: count })}</p>
        {!picked.active && page.status === "ok" && count > 0 && <Button variant="tonal" size="m" icon={Download} className={select.all} onClick={() => host.start({ label: zipLabel, load: loadAll })}>{t("unduh.all", { n: count })}</Button>}
      </div>
    </div>
    {page.status === "memuat" && <ul className={grid.grid} aria-hidden>{Array.from({ length: 12 }, (_, index) => <li key={index}><Skeleton shape="block" className={css.tileSkeleton} /></li>)}</ul>}
    {page.status === "offline" && <Banner tone="offline" title={t("fotografer.gal.offlineTitle")} action={{ label: t("shell.retry"), onClick: () => { setPage(current => ({ ...current, status: "memuat" })); load(null); } }}>{t("fotografer.gal.offlineBody")}</Banner>}
    {page.status === "ok" && !page.items.length && <EmptyState icon={Images} title={t("fotografer.gal.empty")} size="s">{t("fotografer.gal.emptyBody")}</EmptyState>}
    {page.status === "ok" && page.items.length > 0 && <ul className={grid.grid} aria-label={t("fotografer.gal.grid", { title: albumTitle(album, lang) })}>
      {page.items.map((item, index) => <li key={item.id}>
        <SelectTile className={grid.tile} label={t("fotografer.gal.photoAlt", { name: item.photographer.name, time: time(item) })} selecting={picked.active} selected={picked.has(item.id)}
          onOpen={() => setOpen(item)} onToggle={shift => (shift ? picked.range(shown, shown[index]) : picked.toggle(shown[index]))} onEnter={() => picked.enter(shown[index])}>
          <PhotoFill tone={tone(item.id)} className={grid.fill} />
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived storage addresses from the server */}
          {item.urls.tile && <img className={grid.img} src={item.urls.tile} alt="" loading="lazy" decoding="async" onError={event => { const image = event.currentTarget; if (item.urls.medium && image.src !== item.urls.medium) image.src = item.urls.medium; }} />}
        </SelectTile>
      </li>)}
    </ul>}
    {page.status === "ok" && page.next && <div className={grid.more} ref={sentinel}>
      {failed && <p className={grid.failed} role="alert">{t("momen.gal.loadFailed")}</p>}
      <Button variant="text" loading={busy} loadingLabel={t("momen.loadingShort")} onClick={() => load(page.next)}>{failed ? t("shell.retry") : t("momen.gal.loadMore")}</Button>
    </div>}
    {page.status === "ok" && <SelectLayer select={picked} shown={shown} host={host} scope={{ allKey: "unduh.menu.allAlbum", total: count, loadAll, zipLabel }} />}
    <PhotoViewerSheet open={!!open} onClose={() => setOpen(null)}
      target={open ? {
        id: open.id, source: { view: open.urls.view, download: open.urls.download, name: open.fileName }, aspect: open.width / open.height,
        detail: { id: open.id, owner: { name: [open.photographer.name, open.photographer.label].filter(Boolean).join(" · ") }, mine: false, sessionTitle: albumTitle({ kind: album.kind, title: open.album.title }, lang), takenAt: open.takenAt },
      } : null} />
  </div>;
}

export function PhotographerTab({ demo, initialAlbum, download }: { demo?: PhotographerDemo; /** ?album=<id> in the address. */ initialAlbum?: string | null; /** Previews and tests: a fake fetch and a sample list for "select all". */ download?: DownloadDemo }) {
  const t = useT();
  const { lang } = useLang();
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

  function open(album: AlbumSummary | null) {
    setAlbumId(album?.id ?? null);
    // In the address (Back, a shared link), without a navigation.
    if (typeof window !== "undefined" && !demo) window.history.replaceState(window.history.state, "", mainWamPath.gallery("fotografer", album?.id));
  }

  const album = albumId ? state.albums.find(item => item.id === albumId) ?? null : null;
  if (state.status === "memuat") return <AlbumsSkeleton />;
  if (state.status === "menunggu") return <EmptyState icon={Hourglass} title={t("peserta.waiting.title")}>{t("fotografer.gal.waiting")}</EmptyState>;
  if (state.status === "offline") return <Banner tone="offline" icon={WifiOff} title={t("fotografer.gal.offlineTitle")} action={{ label: t("shell.retry"), onClick: () => load() }}>{t("fotografer.gal.offlineBody")}</Banner>;
  if (album) return <><AlbumGrid key={album.id} album={album} demo={demo} download={download} host={host} onBack={() => open(null)} />{host.node}</>;
  if (!state.albums.length) return <EmptyState icon={Images} title={t("fotografer.gal.empty")}>{t("fotografer.gal.emptyBody")}</EmptyState>;
  const downloadAlbum = (target: AlbumSummary) => host.start({
    label: [albumTitle(target, lang), target.photographer.name].join(" "),
    load: signal => (demo ? demoList(download, "album", (demo.pages?.[target.id]?.items ?? []).map(photographerItem), target.id) : loadAllIds(albumIds(target.id), signal)),
  });
  return <><AlbumRows albums={state.albums} onOpen={open} onDownload={downloadAlbum} />{host.node}</>;
}
