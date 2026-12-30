import { notFound } from "next/navigation";
import { KirimanAdmin } from "@/components/admin/wam-acara/kiriman/KirimanAdmin";
import { PageHeader } from "@/components/console";
import { WELCOME_TEXT, type KirimanData, type SpecialSend } from "@/lib/main-wam/kiriman";
import { AdminPreviewFrame, previewFlags } from "../Frame";

export const dynamic = "force-dynamic";

const draft = { sendAt: null, cardUntil: null, sentAt: null, sentCount: 0, testSentAt: null, opened: 0, unopened: 0, status: "draf" } as const;

/** Admin WAM 2026 → Kiriman spesial with invented counts (404 in production): ?status=terkirim, ?migrasi=belum (the room card waits). */
export default async function DevAdminKiriman({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const { waiting } = previewFlags(params);
  const kamar: SpecialSend = {
    ...draft, kind: "kamar", title: "{nama}, selamat datang di kamarmu", body: "Ada kartu kecil dan cemilan untukmu. Ketuk untuk membuka.", audience: "penguji", card: WELCOME_TEXT, interns: false,
    ...(waiting ? { title: "", body: "", waiting: true } : {}),
    ...(params.status === "terkirim" ? { audience: "semua", sentAt: "2027-01-05T13:00:00.000Z", sentCount: 60, opened: 43, unopened: 17, status: "terkirim" } as const : {}),
  };
  const data: KirimanData = {
    migrated: true, reach: { penguji: 5, semua: 60 }, internReach: { penguji: 1, semua: 10 },
    video: { storage: true, video: null, poster: null }, invitationVideo: { storage: true, video: null, poster: null },
    sends: [
      kamar,
      { ...draft, kind: "undangan", title: "Undanganmu sudah tiba", body: "Awarding Night malam ini pukul 18.00. Buka undanganmu di aplikasi WAM.", audience: "penguji" },
      { ...draft, kind: "wrapped", title: "WAM 2026 Wrapped-mu siap", body: "Empat hari di Kota Batu, terangkum khusus untukmu.", audience: "penguji" },
    ],
  };
  return <AdminPreviewFrame current="kiriman">
    <PageHeader title="Kiriman spesial" subtitle="Kartu selamat datang di kamar, Undangan Awarding Night, dan WAM 2026 Wrapped: dikirim lewat notifikasi, lalu tampil sebagai kartu khusus di Beranda sampai dibuka." />
    <KirimanAdmin initial={data} preview />
  </AdminPreviewFrame>;
}
