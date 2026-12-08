import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/shared/AdminShell";
import { Prototype, type Kind } from "./Prototype";

export const dynamic = "force-dynamic";

const kinds: Kind[] = ["kunjungan", "gala", "csr", "kartu", "eguide"];

/** Prototype of the event "step list" page (8 Dec 2026), steps following the event kind; hosting a visit is the worked one. Nothing is saved. ?jenis=kunjungan|gala|csr|kartu|eguide&awal=terisi&pilih=1 (pilih=1 shows the kind switcher, for review only) */
export default async function StepsPreviewPage({ searchParams }: { searchParams: Promise<{ awal?: string; jenis?: string; pilih?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { awal, jenis, pilih } = await searchParams;
  const kind = kinds.find(item => item === jenis) ?? "kunjungan";
  return <AdminShell bare><Prototype key={`${kind}-${awal}`} kind={kind} pick={pilih === "1"} start={awal === "terisi" ? "terisi" : "kosong"} /></AdminShell>;
}
