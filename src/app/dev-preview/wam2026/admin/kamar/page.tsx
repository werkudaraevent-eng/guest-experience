import { notFound } from "next/navigation";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { RoomsEditor } from "@/components/admin/wam-acara/isi/RoomsEditor";
import { stayLine } from "@/components/admin/wam-acara/isi/stay";
import { sampleAdminRooms, sampleAdminSettings } from "@/lib/main-wam/admin/sample";
import type { StayBoard } from "@/lib/server/pra-wam/stay";
import { AdminPreviewFrame, previewFlags } from "../Frame";

export const dynamic = "force-dynamic";

/**
 * Admin WAM 2026 → Kamar without signing in (404 in production): ?isi=kosong, ?migrasi=belum,
 * ?hapus=awal (HR's delete date before the event ends), ?terbit=0, ?nomor=terbuka (the numbers are shared), ?hr=tutup (the pairing cannot be opened).
 * Changes go to the real routes, so they are refused here.
 */
export default async function DevAdminKamar({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const { waiting, empty } = previewFlags(params);
  const settings = sampleAdminSettings();
  const rooms = empty ? [] : sampleAdminRooms();
  const details = {
    form: { id: "00000000-0000-4000-8099-000000000001", name: "Kuesioner WAM (contoh)", published: params.terbit !== "0", stayDeleteOn: params.hapus === "awal" ? "2027-01-05" : "2027-01-20" },
    rooms, stayReady: true, migrated: !waiting,
  };
  const board: StayBoard | null = params.hr === "tutup" ? null : {
    migrated: true, publishedAt: params.terbit === "0" ? null : "2026-12-20T03:00:00Z", unanswered: 0, waiting: [],
    rooms: rooms.map(room => ({
      id: room.id, name: room.name, kind: room.kind, capacity: room.capacity, reviewed: false, blocked: [], notes: [],
      people: room.people.map(person => ({ id: person.id, name: person.fullName, department: person.department, gender: null, facts: [] })),
    })),
  };
  return <AdminPreviewFrame current="kamar">
    <RoomsEditor key={JSON.stringify(params)} board={board} details={details} numbersShared={params.nomor === "terbuka"} eventEnd={settings.event.endDate} stay={stayLine(settings.event)} infoHref="#"
      crumbs={wamAcaraCrumbs("kamar")} title="Kamar" />
  </AdminPreviewFrame>;
}
