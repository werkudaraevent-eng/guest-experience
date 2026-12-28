import { notFound } from "next/navigation";
import { ChoicesAdmin } from "@/components/admin/wam-acara/pilihan/ChoicesAdmin";
import { AdminPreviewFrame, previewFlags } from "../Frame";
import { resultOf } from "../../menu-kereta";

export const dynamic = "force-dynamic";

/** Admin WAM 2026 → Pilihan peserta with invented people (404 in production): the menu there is shown, the one back still hidden. ?isi=kosong, ?migrasi=belum. */
export default async function DevAdminPilihan({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { waiting, empty } = previewFlags(await searchParams);
  const choices = empty ? [] : [resultOf("berangkat"), resultOf("pulang", { active: false, answered: 0, options: resultOf("pulang").options.map(option => ({ ...option, taken: 0, people: [] })) })];
  return <AdminPreviewFrame current="pilihan"><ChoicesAdmin initial={{ migrated: !waiting, choices }} now="2026-12-30T10:00:00+07:00" preview /></AdminPreviewFrame>;
}
