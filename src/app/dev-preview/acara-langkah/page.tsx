import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/shared/AdminShell";
import { Prototype } from "./Prototype";

export const dynamic = "force-dynamic";

/** Prototype of the event "step list" page (8 Dec 2026): what a committee member sees after creating an event. Nothing is saved. ?awal=kosong|terisi&jenis=csr */
export default async function StepsPreviewPage({ searchParams }: { searchParams: Promise<{ awal?: string; jenis?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { awal, jenis } = await searchParams;
  return <AdminShell bare><Prototype start={awal === "terisi" ? "terisi" : "kosong"} csr={jenis === "csr"} /></AdminShell>;
}
