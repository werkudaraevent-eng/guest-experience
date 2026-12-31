import { notFound } from "next/navigation";
import { PageHeader } from "@/components/console";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { AdminPreviewFrame, previewFlags } from "../Frame";
import { PemantauPreview } from "./Preview";

export const dynamic = "force-dynamic";

/** ?isi=kosong: before anyone sent anything. */
export default async function DevAdminPemantau({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminPreviewFrame current="pemantau">
    <PageHeader crumbs={wamAcaraCrumbs("pemantau")} title="Pemantau" subtitle="Poin tiap peserta dan semua konten yang mereka kirim (pratinjau data contoh)." />
    <PemantauPreview empty={previewFlags(await searchParams).empty} />
  </AdminPreviewFrame>;
}
