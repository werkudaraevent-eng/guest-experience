import { notFound } from "next/navigation";
import { PageHeader } from "@/components/console";
import { PesertaMbtiAdmin } from "@/components/admin/wam-acara/peserta/PesertaMbtiAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { AdminPreviewFrame } from "../Frame";

export const dynamic = "force-dynamic";

export default function DevAdminPeserta() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminPreviewFrame current="peserta">
    <PageHeader crumbs={wamAcaraCrumbs("peserta")} title="Peserta & MBTI" subtitle="Profil lengkap peserta, tipe MBTI, dan jawaban kuesioner Pra WAM (pratinjau data contoh)." />
    <PesertaMbtiAdmin preview />
  </AdminPreviewFrame>;
}
