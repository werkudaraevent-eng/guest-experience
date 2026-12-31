import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { PointHistoryScreen } from "@/components/main-wam/peserta/saya/PointHistoryScreen";
import { PointHistorySkeleton } from "@/components/main-wam/peserta/Skeletons";
import { NO_POINT_PARTS, type PointHistoryRow } from "@/lib/main-wam/poin";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** The share of a kelompok of 10 with 260 points of Misi kelompok. */
const SHARE = 26;
const ROWS: PointHistoryRow[] = [
  { id: "p1", kind: "gratitude", points: 35, label: "Gratitude di status Momen", at: "2027-01-05T15:24:00+07:00" },
  { id: "p2", kind: "momen", points: 20, label: "Posting Momen", at: "2027-01-05T15:22:00+07:00" },
  { id: "p9", kind: "momen", points: -20, label: "Posting Momen", at: "2027-01-05T15:05:00+07:00", withdrawn: "spam" },
  { id: "p8", kind: "momen", points: 20, label: "Posting Momen", at: "2027-01-05T15:05:00+07:00" },
  { id: "p10", kind: "momen", points: 5, label: "Posting Momen", at: "2027-01-05T14:52:00+07:00", doubt: true },
  { id: "p6", kind: "interaksi", points: 16, label: "Reaksi dan komentar", at: "2027-01-05T14:40:00+07:00" },
  { id: "p7", kind: "instan", points: 5, label: "Posting Instan", at: "2027-01-05T14:10:00+07:00" },
  { id: "p3", kind: "misi", points: 50, label: "Foto bersama tim di Alun-alun Batu", at: "2027-01-05T13:10:00+07:00" },
  { id: "p4", kind: "karbon", points: 30, label: "Mengisi Jejak karbon", at: "2027-01-05T09:05:00+07:00" },
  { id: "p5", kind: "manual", points: 10, label: "Bantu panitia di registrasi", at: "2027-01-05T07:45:00+07:00" },
];

/** Rincian poin with sample data (dev-preview): ?status=memuat|kosong|belum-migrasi, ?tim=tanpa (no kelompok). */
export default async function PreviewPoints({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const lang = previewLang(params);
  const now = previewTime({ waktu: "teamBuilding" });
  const path = mainWamPath.pointHistory;
  if (params.status === "memuat") return <Frame path={path} now={now} lang={lang}><PointHistorySkeleton /></Frame>;
  const rows = params.status === "kosong" || params.status === "belum-migrasi" ? [] : ROWS;
  return <Frame path={path} now={now} lang={lang}>
    <PointHistoryScreen rows={rows} total={rows.length ? rows.reduce((sum, row) => sum + row.points, 0) + SHARE : 0} migrated={params.status !== "belum-migrasi"}
      parts={rows.length ? { mandiri: 50, share: SHARE, momen: 81, karbon: 30, manual: 10 } : NO_POINT_PARTS}
      team={params.tim === "tanpa" ? null : { name: "OPUS", kelompok: rows.length ? 260 : 0, mandiri: rows.length ? 410 : 0 }} />
  </Frame>;
}
