import { notFound } from "next/navigation";
import { PageHeader } from "@/components/console";
import { OperasiAdmin } from "@/components/admin/wam-acara/operasi/OperasiAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { AdminPreviewFrame } from "../Frame";

export const dynamic = "force-dynamic";

export default function DevAdminOperasi() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminPreviewFrame current="operasi">
    <PageHeader crumbs={wamAcaraCrumbs("operasi")} title="Moderasi & Acara" subtitle="Moderasi posting Momen dan komentar, kontrol ranking & Award Night, WAM Wrapped, Kru Intern, dan rekap Jejak Karbon." />
    <OperasiAdmin preview />
  </AdminPreviewFrame>;
}
