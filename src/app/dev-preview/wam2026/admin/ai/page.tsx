import { notFound } from "next/navigation";
import { PageHeader } from "@/components/console";
import { AiPromptAdmin } from "@/components/admin/wam-acara/ai/AiPromptAdmin";
import { MoxyUsageCard } from "@/components/admin/wam-acara/ai/MoxyUsageCard";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { moxyUsageOf } from "@/lib/main-wam/admin/moxy-usage";
import { AdminPreviewFrame } from "../Frame";

/** Made-up numbers, as the database's summary gives them. */
const SAMPLE = moxyUsageOf({
  people: 47,
  days: [[184, 41, 3], [96, 30, 0], [58, 22, 1], [21, 12, 0], [9, 6, 0], [14, 8, 0], [6, 4, 0], [3, 2, 1], [1, 1, 0]].map(([questions, people, failed], index) => ({
    day: new Date(Date.UTC(2027, 0, 8 - index)).toISOString().slice(0, 10), questions, people, failed,
    models: [{ model: "claude-sonnet-5-5", input: questions * 9_000, cacheRead: 0, cacheWrite: 0, output: questions * 350 }],
  })),
});

export const dynamic = "force-dynamic";

export default function DevAdminAi() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminPreviewFrame current="ai">
    <PageHeader crumbs={wamAcaraCrumbs("ai")} title="Verifikasi AI" subtitle="Gunakan kunci AI terpusat dari Super Admin dan atur System Prompt verifikasi foto untuk Misi, BNS Bingo Thriller, dan Jatim Park Time Bank Race." />
    <AiPromptAdmin preview status={{ ready: true, activeProvider: "Gemini (Super Admin)", activeModel: "gemini-2.5-flash", fallbacks: ["OpenAI"] }}><MoxyUsageCard usage={SAMPLE} /></AiPromptAdmin>
  </AdminPreviewFrame>;
}
