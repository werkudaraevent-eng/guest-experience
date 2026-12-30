import { notFound } from "next/navigation";
import { PageHeader } from "@/components/console";
import { OperasiAdmin } from "@/components/admin/wam-acara/operasi/OperasiAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { sampleAwardAdmin } from "@/lib/main-wam/award-night-sample";
import { AdminPreviewFrame } from "../Frame";

export const dynamic = "force-dynamic";

/** ?skor=terkunci: the tab Klasemen & Award Night after the lock. */
export default async function DevAdminOperasi({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminPreviewFrame current="operasi">
    <PageHeader crumbs={wamAcaraCrumbs("operasi")} title="Moderasi & Acara" subtitle="Moderasi posting Momen dan komentar, kontrol ranking & Awarding Night, WAM Wrapped, Kru Intern, dan rekap Jejak Karbon." />
    <OperasiAdmin preview award={sampleAwardAdmin((await searchParams).skor === "terkunci")} />
  </AdminPreviewFrame>;
}
