import { notFound } from "next/navigation";
import { PageHeader } from "@/components/console";
import { AiPromptAdmin } from "@/components/admin/wam-acara/ai/AiPromptAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { AdminPreviewFrame } from "../Frame";

export const dynamic = "force-dynamic";

export default function DevAdminAi() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AdminPreviewFrame current="ai">
    <PageHeader crumbs={wamAcaraCrumbs("ai")} title="Verifikasi AI" subtitle="Gunakan kunci AI terpusat dari Super Admin dan atur System Prompt verifikasi foto untuk Misi, BNS Bingo Thriller, dan Jatim Park Time Bank Race." />
    <AiPromptAdmin preview status={{ ready: true, activeProvider: "Gemini (Super Admin)", activeModel: "gemini-2.5-flash", fallbacks: ["OpenAI"] }} />
  </AdminPreviewFrame>;
}
