import { notFound } from "next/navigation";
import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { AiSettings } from "@/components/admin/super/AiSettings";
import { SuperAdminFrame } from "@/components/admin/super/SuperAdminFrame";
import { PageHeader } from "@/components/console";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { readAiSettings } from "@/lib/server/ai/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Asisten AI · Super admin" };

/** Super admin (9 Des 2026): the AI providers' keys, models and effort for the assistant (docs/rancangan-asisten-ai.md). */
export default async function SuperAiPage() {
  if ((await requireAdminPage()) !== "super") notFound();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const initial = await readAiSettings();
  return <SuperAdminFrame current="ai">
    <PageHeader title="Asisten AI" subtitle="Kunci API penyedia AI untuk asisten yang membaca foto dan tugas lain. Pilih model dan effort tiap penyedia, lalu tes." />
    <AiSettings initial={initial} />
  </SuperAdminFrame>;
}
