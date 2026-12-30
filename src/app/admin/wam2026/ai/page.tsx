import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { AiPromptAdmin, type AiStatusSummary } from "@/components/admin/wam-acara/ai/AiPromptAdmin";
import { MoxyUsageCard } from "@/components/admin/wam-acara/ai/MoxyUsageCard";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { activeOf, isUsable, providerName } from "@/lib/ai/settings";
import { AI_PROMPT_TASKS } from "@/lib/main-wam/admin/ai-prompts";
import { requireAdminPage } from "@/lib/server/admin-session";
import { readAiSettings } from "@/lib/server/ai/store";
import { isSupabaseConfigured } from "@/lib/server/config";
import { loadAiPrompt } from "@/lib/server/main-wam/misi/ai-verifier";
import { readMoxyUsage } from "@/lib/server/main-wam/moxy-usage";

export const dynamic = "force-dynamic";
export const metadata = { title: `Verifikasi AI · ${WAM_EVENT_ADMIN_LABEL}` };

export default async function AiAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;

  let status: AiStatusSummary = { ready: false, activeProvider: null, activeModel: null, fallbacks: [] };
  try {
    const view = await readAiSettings();
    const active = activeOf(view);
    const fallbacks = view.providers.filter(p => isUsable(p) && p.provider !== active?.provider).map(providerName);
    status = {
      ready: Boolean(active),
      activeProvider: active ? providerName(active) : null,
      activeModel: active?.model ?? null,
      fallbacks,
    };
  } catch {
    status = { ready: false, activeProvider: null, activeModel: null, fallbacks: [] };
  }

  const [prompts, usage] = await Promise.all([
    Promise.all(AI_PROMPT_TASKS.map(key => loadAiPrompt(key))),
    readMoxyUsage().catch(() => null),
  ]);

  return <WamAcaraFrame current="ai">
    <PageHeader crumbs={wamAcaraCrumbs("ai")} title="Verifikasi AI" subtitle="Gunakan kunci AI terpusat dari Super Admin dan atur System Prompt verifikasi foto untuk Misi, BNS Bingo Thriller, dan Jatim Park Time Bank Race, serta penilaian gratitude di Momen." />
    <AiPromptAdmin initial={prompts} status={status}><MoxyUsageCard usage={usage} /></AiPromptAdmin>
  </WamAcaraFrame>;
}
