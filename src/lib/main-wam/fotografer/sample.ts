import type { Lang } from "@/lib/main-wam/i18n";
import { demoPicture } from "@/lib/main-wam/momen/viewer";
import { sampleSessionIds, sampleSessions, sampleSettings } from "@/lib/main-wam/sample";
import type { UploadItem } from "@/components/main-wam/fotografer/upload/engine";
import type { PortalAlbumCount, PortalState } from "@/lib/server/main-wam/fotografer/portal";
import { albumChoices, dayKey, sessionKey, TEAM_ID, TEAM_NAME } from "./album";
import { downloadName } from "./schema";
import type { AlbumSummary, PhotographerPhotoItem } from "./types";

/*
 * Sample data for the previews and the tests of the photographer gallery (made-up names, the repo's own demo pictures: no real photo,
 * no real person). Never used outside dev-preview and tests.
 */

const D2 = "2027-01-05", D3 = "2027-01-06";
const person = (id: string, name: string, label: string | null) => ({ id, name, label });
export const samplePhotographers = {
  rina: person("00000000-0000-4000-8f00-000000000001", "Rina Lensa", "Studio Aksara"),
  bimo: person("00000000-0000-4000-8f00-000000000002", "Bimo Kamera", null),
};
const uid = (kind: number, n: number) => `00000000-0000-4000-8f${String(kind).padStart(2, "0")}-${String(n).padStart(12, "0")}`;

/** The albums of the sample gallery: two photographers, two days, a session or a whole day each, and Umum. */
export const sampleAlbums: AlbumSummary[] = [
  { id: uid(1, 1), key: sessionKey(sampleSessionIds.gala), kind: "sesi", title: "Gala Dinner & Awarding", day: D3, sortAt: `${D3}T12:00:00.000Z`, photos: 212, photographer: samplePhotographers.rina, cover: demoPicture(6) },
  { id: uid(1, 2), key: dayKey(D3), kind: "hari", title: "Seluruh hari", day: D3, sortAt: `${D3}T00:00:00+07:00`, photos: 48, photographer: samplePhotographers.bimo, cover: demoPicture(11) },
  { id: uid(1, 3), key: sessionKey(sampleSessionIds["team-building"]), kind: "sesi", title: "Team building", day: D2, sortAt: `${D2}T08:00:00.000Z`, photos: 86, photographer: samplePhotographers.rina, cover: demoPicture(3) },
  { id: uid(1, 4), key: sessionKey(sampleSessionIds.pemaparan), kind: "sesi", title: "Pemaparan departemen", day: D2, sortAt: `${D2}T01:00:00.000Z`, photos: 124, photographer: samplePhotographers.rina, cover: demoPicture(9) },
  { id: uid(1, 5), key: sessionKey(sampleSessionIds.pemaparan), kind: "sesi", title: "Pemaparan departemen", day: D2, sortAt: `${D2}T01:00:00.000Z`, photos: 37, photographer: samplePhotographers.bimo, cover: demoPicture(14) },
  { id: uid(1, 6), key: "umum", kind: "umum", title: "Umum", day: null, sortAt: null, photos: 12, photographer: samplePhotographers.rina, cover: demoPicture(20) },
];

/** The team's albums beside them: a session the photographers were at too, and Umum. */
export const sampleTeamAlbums: AlbumSummary[] = [
  { id: uid(1, 7), key: sessionKey(sampleSessionIds.pemaparan), kind: "sesi", title: "Pemaparan departemen", day: D2, sortAt: `${D2}T01:00:00.000Z`, photos: 29, photographer: person(TEAM_ID, TEAM_NAME, null), cover: demoPicture(8) },
  { id: uid(1, 8), key: "umum", kind: "umum", title: "Umum", day: null, sortAt: null, photos: 9, photographer: person(TEAM_ID, TEAM_NAME, null), cover: demoPicture(17) },
];

/** `n` photos of an album, newest capture first, landscape and portrait in turn (the demo pictures stand in for both). */
export function samplePhotos(album: AlbumSummary, n: number, from = 0): PhotographerPhotoItem[] {
  return Array.from({ length: n }, (_, index) => {
    const at = from + index;
    const id = uid(2, Number(album.id.slice(-4)) * 1000 + at);
    const landscape = at % 3 !== 2;
    const picture = demoPicture(at + Number(album.id.slice(-2)));
    const minutes = 59 - (at % 60), hour = 18 - Math.floor(at / 60);
    const takenAt = `${album.day ?? D2}T${String(Math.max(6, hour)).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String((at * 7) % 60).padStart(2, "0")}+07:00`;
    return {
      id, urls: { tile: picture, medium: picture, view: picture, download: picture }, fileName: downloadName(takenAt, id).replace(/\.jpg$/, ".svg"),
      width: landscape ? 2560 : 1707, height: landscape ? 1707 : 2560, takenAt,
      album: { id: album.id, title: album.title, key: album.key, day: album.day }, photographer: album.photographer,
    } satisfies PhotographerPhotoItem;
  });
}

/** The demo of Galeri → Fotografer with the first album's page ready. */
export const sampleAlbumPages = (): Record<string, { items: PhotographerPhotoItem[]; next?: string | null; total?: number }> => Object.fromEntries(
  [...sampleAlbums, ...sampleTeamAlbums].map(album => [album.id, { items: samplePhotos(album, Math.min(album.photos, 18)), next: album.photos > 18 ? "f~2027-01-05T02:00:00.000Z~00000000-0000-4000-8f02-000000000001" : null, total: album.photos }]),
);

/** What the portal page opens with for the sample photographer. */
export function samplePortalState(lang: Lang = "id", over: Partial<PortalState> = {}): PortalState {
  const settings = sampleSettings();
  return {
    photographer: { name: samplePhotographers.rina.name, label: samplePhotographers.rina.label }, expiresAt: "2027-01-08T16:59:00.000Z",
    choices: albumChoices(sampleSessions.filter(session => session.status === "terbit"), settings.event, lang), suggested: sessionKey(sampleSessionIds.pemaparan),
    counts: sampleOwnCounts, total: sampleOwnCounts.reduce((sum, row) => sum + row.photos, 0), limit: 5000, storageReady: true, ...over,
  };
}
export const sampleOwnCounts: PortalAlbumCount[] = [
  { key: sessionKey(sampleSessionIds.pemaparan), kind: "sesi", title: "Pemaparan departemen", photos: 124 },
  { key: sessionKey(sampleSessionIds["team-building"]), kind: "sesi", title: "Team building", photos: 86 },
  { key: "umum", kind: "umum", title: "Umum", photos: 12 },
];
export const sampleOwnPhotos = (n = 18): PhotographerPhotoItem[] => samplePhotos(sampleAlbums[3], n);

/** A queue in the middle of a big upload: finished ones, some in flight at different points, a failure, and the rest waiting. */
export function sampleQueue(kind: "antrean" | "gagal" | "selesai" | "banyak"): UploadItem[] {
  const item = (index: number, state: UploadItem["state"], progress: number, error: string | null = null): UploadItem => ({
    id: `${index}`.padStart(32, "0"), name: `DSC_${String(4200 + index).padStart(4, "0")}.JPG`, size: 24_000_000 + index * 1_000, albumKey: sessionKey(sampleSessionIds.pemaparan), state, progress, error,
    preview: state === "menunggu" || state === "dilewati" ? null : demoPicture(index),
  });
  if (kind === "selesai") return Array.from({ length: 36 }, (_, index) => item(index, index < 4 ? "dilewati" : "selesai", 1));
  if (kind === "gagal") return [...Array.from({ length: 20 }, (_, index) => item(index, "selesai", 1)), item(20, "gagal", 0.3, "Tidak ada sinyal."), item(21, "gagal", 0.3, "Foto terlalu besar. Kecilkan fotonya lalu coba lagi."), item(22, "gagal", 0, "Foto ini belum bisa dibuka. Coba ekspor ke JPEG.")];
  const done = kind === "banyak" ? 188 : 31;
  return [
    ...Array.from({ length: Math.min(done, 40) }, (_, index) => item(index, "selesai", 1)),
    item(1000, "mengirim", 0.82), item(1001, "mengirim", 0.46), item(1002, "disiapkan", 0.12),
    ...Array.from({ length: kind === "banyak" ? 410 : 24 }, (_, index) => item(1100 + index, "menunggu", 0)),
    item(1003, "gagal", 0.3, "Tidak ada sinyal."),
  ];
}
