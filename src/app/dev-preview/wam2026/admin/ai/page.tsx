import { notFound } from "next/navigation";
import { PageHeader } from "@/components/console";
import { AiPromptAdmin } from "@/components/admin/wam-acara/ai/AiPromptAdmin";
import { AiUsageCard } from "@/components/admin/wam-acara/ai/AiUsageCard";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { aiUsageOf } from "@/lib/main-wam/admin/ai-usage";
import { AdminPreviewFrame } from "../Frame";

/** Made-up numbers, as the database's summary gives them. */
const models = (calls: number, input: number, output: number) => [{ model: "claude-sonnet-5-5", input: calls * input, cacheRead: 0, cacheWrite: 0, output: calls * output }];
const SAMPLE = aiUsageOf({
  people: 47,
  tasks: ([["moxy", 392, 5, 9_000, 350], ["momen_kualitas", 618, 7, 5_200, 260], ["momen_gratitude", 240, 1, 400, 120], ["night_bingo", 88, 2, 2_100, 160], ["nilai_nama", 131, 0, 500, 60], ["uji_prompt", 4, 0, 2_000, 150]] as const)
    .map(([task, calls, failed, input, output]) => ({ task, calls, failed, models: models(calls, input, output) })),
  days: [[620, 7], [381, 4], [244, 3], [131, 1], [40, 0], [31, 0], [14, 0], [9, 0], [3, 0]].map(([calls, failed], index) => ({
    day: new Date(Date.UTC(2027, 0, 8 - index)).toISOString().slice(0, 10), calls, failed, models: models(calls, 5_000, 260),
  })),
});

export const dynamic = "force-dynamic";

export default function DevAdminAi() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminPreviewFrame current="ai">
    <PageHeader crumbs={wamAcaraCrumbs("ai")} title="Verifikasi AI" subtitle="Gunakan kunci AI terpusat dari Super Admin dan atur System Prompt verifikasi foto untuk Misi, BNS Bingo Thriller, dan Jatim Park Time Bank Race." />
    <AiPromptAdmin preview status={{ ready: true, activeProvider: "Gemini (Super Admin)", activeModel: "gemini-2.5-flash", fallbacks: ["OpenAI"] }}><AiUsageCard usage={SAMPLE} /></AiPromptAdmin>
  </AdminPreviewFrame>;
}
