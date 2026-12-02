import type { ReactNode } from "react";
import { DevFrame } from "@/components/main-wam/dev/DevFrame";
import { InvalidLink } from "@/components/main-wam/fotografer/InvalidLink";
import { Portal } from "@/components/main-wam/fotografer/Portal";
import { LangProvider } from "@/components/main-wam/i18n";
import { Gallery } from "@/components/main-wam/momen/Gallery";
import { MainWamTheme } from "@/components/main-wam/theme";
import { sampleAlbumPages, sampleAlbums, sampleOwnCounts, sampleOwnPhotos, samplePortalState, sampleQueue } from "@/lib/main-wam/fotografer/sample";
import { t, type Lang } from "@/lib/main-wam/i18n";
import { sampleGalleryMine, sampleTagged } from "@/lib/main-wam/momen/sample";
import { DemoGallery } from "./unduh-demo";
import { UNDUH_STATES, unduhLook, type DemoSwitches, type UnduhState } from "./unduh-states";
import { sampleSessions, sampleTime } from "@/lib/main-wam/sample";
import { mainWamPath } from "@/lib/routes";

/*
 * Galeri → Fotografer (F01…) and the photographers' portal (F02…) with sample data, no sign-in, 404 in production:
 * /dev-preview/wam2026/momen?layar=F01 … (?lang=en, ?mode=dark|light|system for the portal). F02-unggah runs a pretend upload
 * (pick photos and watch them go; nothing leaves the browser).
 */

export const FOTOGRAFER_LAYAR = [
  "F01", "F01-album", "F01-album-banyak", "F01-album-kosong", "F01-kosong", "F01-memuat", "F01-offline", "F01-menunggu",
  ...UNDUH_STATES.map(state => `F01-${state}`), "F01-daftar-unduh",
  "F02", "F02-antrean", "F02-banyak", "F02-gagal", "F02-selesai", "F02-kosong", "F02-memuat", "F02-gagal-muat", "F02-unggah", "F02-tidak-berlaku", "F02-tanpa-penyimpanan",
] as const;

const published = sampleSessions.filter(session => session.status === "terbit");
const now = sampleTime("pemaparan");
const LINK = `fg_${"P".repeat(43)}`;

export function fotograferPreview(layar: string, lang: Lang, mode: string | undefined, switches: DemoSwitches = {}): ReactNode {
  if (layar.startsWith("F01")) {
    const galleryProps = (photographers: Parameters<typeof Gallery>[0]["photographers"]): Parameters<typeof Gallery>[0] => ({
      tab: "fotografer", own: { items: sampleGalleryMine, next: null, total: sampleGalleryMine.length, migrated: true }, tagged: { items: sampleTagged, next: null, total: sampleTagged.length, migrated: true },
      sessions: published.map(session => ({ id: session.id, title: session.title })), mozaik: true, migrated: true, nowIso: now.toISOString(), demo: true, photographers,
    });
    const gallery = (photographers: Parameters<typeof Gallery>[0]["photographers"]) => <DevFrame path={mainWamPath.gallery("fotografer")} waktu="pemaparan" lang={lang}>
      <Gallery {...galleryProps(photographers)} />
    </DevFrame>;
    const pages = sampleAlbumPages();
    // Select mode and the download sheet inside an album (or from the album list's download button), with a fake fetch.
    const state = layar.slice(4);
    if (layar === "F01-daftar-unduh") return <DevFrame path={mainWamPath.gallery("fotografer")} waktu="pemaparan" lang={lang}>
      <DemoGallery gallery={galleryProps({ status: "ok", albums: sampleAlbums, pages })} look={{ ...unduhLook("unduh", "album", switches), steps: [{ click: "Unduh semua foto di Pemaparan departemen" }] }} />
    </DevFrame>;
    if ((UNDUH_STATES as readonly string[]).includes(state)) {
      return <DevFrame path={mainWamPath.gallery("fotografer")} waktu="pemaparan" lang={lang}>
        <DemoGallery gallery={galleryProps({ status: "ok", albums: sampleAlbums, pages, open: sampleAlbums[3].id })} look={unduhLook(state as UnduhState, "album", switches)} />
      </DevFrame>;
    }
    switch (layar) {
      case "F01-album": return gallery({ status: "ok", albums: sampleAlbums, pages, open: sampleAlbums[3].id });
      case "F01-album-banyak": return gallery({ status: "ok", albums: sampleAlbums, pages, open: sampleAlbums[0].id });
      case "F01-album-kosong": return gallery({ status: "ok", albums: sampleAlbums, pages: { [sampleAlbums[5].id]: { items: [], total: 0 } }, open: sampleAlbums[5].id });
      case "F01-kosong": return gallery({ status: "ok", albums: [] });
      case "F01-memuat": return gallery({ status: "memuat" });
      case "F01-offline": return gallery({ status: "offline" });
      case "F01-menunggu": return gallery({ status: "menunggu" });
      default: return gallery({ status: "ok", albums: sampleAlbums, pages });
    }
  }

  const themeMode = mode === "dark" || mode === "light" ? mode : "system";
  const page = (children: ReactNode) => <MainWamTheme theme={null} mode={themeMode}><LangProvider lang={lang}>{children}</LangProvider></MainWamTheme>;
  if (layar === "F02-tidak-berlaku") return page(<InvalidLink t={(key, vars) => t(lang, key, vars)} />);
  const state = samplePortalState(lang, layar === "F02-tanpa-penyimpanan" ? { storageReady: false } : layar === "F02-kosong" || layar === "F02-memuat" || layar === "F02-gagal-muat" ? { counts: [], total: 0 } : {});
  const photos = sampleOwnPhotos(18);
  switch (layar) {
    case "F02-antrean": return page(<Portal link={LINK} state={state} demo={{ items: sampleQueue("antrean"), photos, counts: sampleOwnCounts }} />);
    case "F02-banyak": return page(<Portal link={LINK} state={state} demo={{ items: sampleQueue("banyak"), photos, counts: sampleOwnCounts }} />);
    case "F02-gagal": return page(<Portal link={LINK} state={state} demo={{ items: sampleQueue("gagal"), photos, counts: sampleOwnCounts }} />);
    case "F02-selesai": return page(<Portal link={LINK} state={state} demo={{ items: sampleQueue("selesai"), photos, counts: sampleOwnCounts }} />);
    case "F02-kosong": return page(<Portal link={LINK} state={state} demo={{ photos: [], counts: [] }} />);
    case "F02-memuat": return page(<Portal link={LINK} state={state} demo={{ loading: true }} />);
    case "F02-gagal-muat": return page(<Portal link={LINK} state={state} demo={{ failed: true }} />);
    case "F02-unggah": return page(<Portal link={LINK} state={state} demo={{ fake: true, photos: [], counts: [] }} />);
    default: return page(<Portal link={LINK} state={state} demo={{ photos, counts: sampleOwnCounts }} />);
  }
}
