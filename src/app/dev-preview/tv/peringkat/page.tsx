import { notFound } from "next/navigation";
import { fontVars } from "@/components/wellbeing/font";
import { sampleRank } from "../sample-rank";
import { RankPreview } from "./Preview";

export const dynamic = "force-dynamic";

/**
 * The ranking of WAM on a TV, before it is on a list (2 Dec 2026): ?n=40 for how many people (a few
 * for no scrolling, a hundred for a long list), ?tema=werkudara, ?mode=terang. Open it at 1920×1080
 * and at 1080×1920: lying down it is the podium on the left and the list on the right, standing up
 * the podium on top.
 */
export default async function DevTvRankPage({ searchParams }: { searchParams: Promise<{ n?: string; tema?: string; mode?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { n, tema, mode } = await searchParams;
  const count = Number.isFinite(Number(n)) && n !== undefined ? Math.min(300, Math.max(0, Math.round(Number(n)))) : 40;
  // WLM's own type (Plus Jakarta Sans, Barlow Condensed), as the Wellbeing app gives it.
  return <div className={fontVars} style={{ display: "contents" }}><RankPreview rank={sampleRank(count)} look={tema === "werkudara" ? "werkudara" : "dream"} mode={mode === "terang" ? "light" : "dark"} /></div>;
}
