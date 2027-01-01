import { notFound } from "next/navigation";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { VenuesAdmin } from "@/components/admin/wam-acara/tempat/VenuesAdmin";
import { PageHeader } from "@/components/console";
import { sampleVenueBoard } from "@/lib/main-wam/admin/sample-venues";
import { AdminPreviewFrame, previewFlags } from "../Frame";

export const dynamic = "force-dynamic";

/** Admin WAM 2026 → Tempat dan hotel with invented places (404 in production): ?isi=kosong, ?migrasi=belum. */
export default async function DevAdminTempat({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { waiting, empty } = previewFlags(await searchParams);
  const board = sampleVenueBoard();
  return <AdminPreviewFrame current="tempat">
    <PageHeader crumbs={wamAcaraCrumbs("tempat")} title="Tempat dan hotel" subtitle="Cerita tiap tempat di Agenda dan Sekitar hotel, serta isi halaman Info hotel." />
    <VenuesAdmin initial={waiting || empty ? { ...board, venues: [], migrated: !waiting } : board} preview />
  </AdminPreviewFrame>;
}
