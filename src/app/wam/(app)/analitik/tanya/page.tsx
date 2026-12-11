import { notFound } from "next/navigation";
import { TanyaData } from "@/components/pra-wam/tanya/TanyaData";
import { Notice } from "@/components/ui";
import { praWamPath } from "@/lib/routes";
import { assistantReady } from "@/lib/server/ai/tugas/tanya-data";
import { requireMemberPage } from "@/lib/server/pra-wam/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Tanya data · WAM", robots: { index: false } };

/** Tanya data for BoD (10 Des 2026): ask the assistant about WAM data. It needs an AI provider set up in Super admin. */
export default async function AskPage() {
  const member = await requireMemberPage(praWamPath.ask);
  if (!member.roles.includes("bod") && !member.roles.includes("admin")) notFound();
  if (!(await assistantReady())) return <Notice tone="info">Asisten AI belum disiapkan. Minta admin mengisi kunci penyedia di Super admin → Asisten AI, lalu halaman ini siap dipakai.</Notice>;
  return <TanyaData />;
}
