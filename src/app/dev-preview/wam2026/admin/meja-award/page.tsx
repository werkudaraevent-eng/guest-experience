import { notFound } from "next/navigation";
import { MejaAwardAdmin } from "@/components/admin/wam-acara/meja-award/MejaAwardAdmin";
import { sampleAwardAdmin } from "@/lib/main-wam/award-seating-sample";
import { AdminPreviewFrame, previewFlags } from "../Frame";

export const dynamic = "force-dynamic";

/** Admin WAM 2026 → Meja Award Night with 60 invented guests (404 in production): ?isi=kosong, ?migrasi=belum. */
export default async function DevAdminMejaAward({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { waiting, empty } = previewFlags(await searchParams);
  return <AdminPreviewFrame current="meja"><MejaAwardAdmin initial={sampleAwardAdmin(empty, !waiting)} preview /></AdminPreviewFrame>;
}
