import { notFound } from "next/navigation";
import { ConsoleShell } from "@/components/console";
import { PhotographerDetail } from "@/components/admin/wam-acara/fotografer/PhotographerDetail";
import { PhotographersAdmin } from "@/components/admin/wam-acara/fotografer/PhotographersAdmin";
import { TEAM_ID, TEAM_NAME } from "@/lib/main-wam/fotografer/album";
import { sampleAlbums, samplePhotos, sampleTeamAlbums } from "@/lib/main-wam/fotografer/sample";
import type { AdminFotografer, AdminPhotographer, AdminPhotoItem } from "@/lib/server/main-wam/fotografer/admin";
import admin from "@/components/admin/admin.module.css";

export const dynamic = "force-dynamic";

/*
 * Layout check for Admin WAM 2026 → Fotografer with sample photographers, without signing in.
 * ?layar=daftar|kosong|menunggu|detail|detail-kosong|detail-tim  ?buka=tambah|ubah|tautan (a sheet open at first). Saving calls the real API,
 * which refuses without a session. 404 in production.
 */
const albumRows = (photographer: string) => [...sampleAlbums, ...sampleTeamAlbums].filter(album => album.photographer.id === photographer).map((album, index) => ({
  id: album.id, key: album.key, kind: album.kind, title: album.title, day: album.day, photos: album.photos - (index === 0 ? 5 : 0), hidden: index === 0 ? 5 : 0, hiddenAt: null as string | null,
}));
const rina = albumRows("00000000-0000-4000-8f00-000000000001"), bimo = albumRows("00000000-0000-4000-8f00-000000000002").map((album, index) => (index === 1 ? { ...album, hiddenAt: "2027-01-06T05:00:00.000Z" } : album));
const team = albumRows(TEAM_ID);
const total = (albums: { photos: number; hidden: number }[]) => albums.reduce((sum, album) => sum + album.photos + album.hidden, 0);
const base = { tokenMadeAt: "2027-01-02T03:00:00.000Z", createdAt: "2027-01-02T03:00:00.000Z", createdBy: "Admin Contoh", revokedAt: null, expiresAt: null, lastUploadAt: null };
const PHOTOGRAPHERS: AdminPhotographer[] = [
  { ...base, id: "00000000-0000-4000-8f00-000000000001", name: "Rina Lensa", studio: "Studio Aksara", status: "aktif", tokenHint: "k3Zq", expiresAt: "2027-01-08T16:59:00.000Z", lastUploadAt: "2027-01-06T10:12:00.000Z", photos: total(rina), hiddenPhotos: 5, albums: rina },
  { ...base, id: "00000000-0000-4000-8f00-000000000002", name: "Bimo Kamera", studio: null, status: "aktif", tokenHint: "Qw9d", lastUploadAt: "2027-01-05T12:30:00.000Z", photos: total(bimo), hiddenPhotos: 0, albums: bimo },
  { ...base, id: "00000000-0000-4000-8f00-000000000003", name: "Dewi Sorot", studio: "Dewi Sorot Photography", status: "kedaluwarsa", tokenHint: "p0LM", expiresAt: "2027-01-04T16:59:00.000Z", lastUploadAt: "2027-01-04T10:00:00.000Z", photos: 31, hiddenPhotos: 0, albums: [{ id: "00000000-0000-4000-8f00-0000000000aa", key: "umum", kind: "umum", title: "Umum", day: null, photos: 31, hidden: 0, hiddenAt: null }] },
  { ...base, id: "00000000-0000-4000-8f00-000000000004", name: "Anton Bidik", studio: "Bidik Cepat", status: "dicabut", tokenHint: "z81B", revokedAt: "2027-01-05T09:00:00.000Z", photos: 0, hiddenPhotos: 0, albums: [] },
  { ...base, id: TEAM_ID, name: TEAM_NAME, studio: null, status: "aktif", tokenHint: "aaaa", createdBy: "Lapangan (otomatis)", lastUploadAt: "2027-01-06T11:02:00.000Z", photos: total(team), hiddenPhotos: 5, albums: team },
];

export default async function DevPhotographersAdminPage({ searchParams }: { searchParams: Promise<{ layar?: string; buka?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { layar = "daftar", buka } = await searchParams;
  const board: AdminFotografer = layar === "kosong" ? { migrated: true, storageReady: true, photographers: [] }
    : layar === "menunggu" ? { migrated: false, storageReady: true, photographers: [] }
      : { migrated: true, storageReady: layar !== "tanpa-penyimpanan", photographers: PHOTOGRAPHERS };
  const sheet = buka === "tambah" || buka === "ubah" || buka === "tautan" ? buka : undefined;
  const crumbs = [{ label: "WAM", href: "/admin/wam2026" }, { label: "Untuk peserta" }, { label: "Fotografer", href: "/dev-preview/wam2026/admin-fotografer" }];
  let body;
  if (layar.startsWith("detail")) {
    const photographer = layar === "detail" ? PHOTOGRAPHERS[0] : layar === "detail-tim" ? PHOTOGRAPHERS[4] : PHOTOGRAPHERS[3];
    const items: AdminPhotoItem[] = layar === "detail" ? samplePhotos(sampleAlbums[3], 14).map((item, index) => ({ ...item, hidden: index === 2 || index === 7 })) : [];
    body = <PhotographerDetail initial={{ photographer, page: { items, next: layar === "detail" ? "f~2027-01-05T02:00:00.000Z~00000000-0000-4000-8f02-000000000001" : null, total: items.length, migrated: true } }} crumbs={[...crumbs.slice(0, 2), crumbs[2], { label: photographer.name }]} />;
  } else body = <PhotographersAdmin initial={board} crumbs={crumbs} previewSheet={sheet} />;
  return <ConsoleShell theme="admin" area="Admin WAM 2026" storageKey="dev-fotografer-wam" className={admin.shell} person={{ name: "Admin Contoh", sub: "Werkudara" }}
    groups={[{ label: "Untuk peserta", items: [{ key: "fotografer", label: "Fotografer", href: "/dev-preview/wam2026/admin-fotografer" }] }]} current="fotografer" pageTitle="Fotografer">
    {body}
  </ConsoleShell>;
}
