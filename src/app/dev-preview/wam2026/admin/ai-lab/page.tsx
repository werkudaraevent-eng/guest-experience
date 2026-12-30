import { notFound } from "next/navigation";
import { AiLabAdmin } from "@/components/admin/wam-acara/ai-lab/AiLabAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { PageHeader } from "@/components/console";
import { LAB_HOURS, type LabBoard, type LabPhase } from "@/lib/main-wam/ai-lab";
import { AdminPreviewFrame, previewFlags } from "../Frame";

export const dynamic = "force-dynamic";

const file = (n: number, name: string, mb: number, by: string, time: string) => ({ id: `f${n}`, name, size: mb * 1024 * 1024, by, at: `2027-01-06T${time}:00+07:00` });
const FILES = [
  [file(1, "Presentasi Tim Contoh 1.pptx", 8.4, "Rani", "12:05"), file(2, "Video produk.mp4", 62.3, "Bima", "12:40")],
  [file(3, "Katalog_final_revisi_terakhir_sekali_untuk_presentasi_siang.pdf", 3.1, "Citra", "11:48")],
  [], [file(4, "Ide produk.key", 21, "Dodi", "13:10")], [], [],
];

/** Admin WAM 2026 → AI Lab with invented files (404 in production): ?isi=kosong, ?fase=belum|tutup, ?simpan=ya (its buttons call the API). */
export default async function DevAdminAiLab({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const { empty } = previewFlags(params);
  const phase: LabPhase = params.fase === "belum" || params.fase === "tutup" ? params.fase : "buka";
  const board: LabBoard = { hours: LAB_HOURS, phase, storage: true, groups: FILES.map((files, index) => ({ id: `g${index}`, number: index + 1, name: `Tim Contoh ${index + 1}`, files: empty ? [] : files })) };
  return <AdminPreviewFrame current="lab">
    <PageHeader crumbs={wamAcaraCrumbs("lab")} title="AI Lab" subtitle="File yang diunggah tiap kelompok dari HP mereka." />
    <AiLabAdmin initial={board} preview={params.simpan !== "ya"} />
  </AdminPreviewFrame>;
}
