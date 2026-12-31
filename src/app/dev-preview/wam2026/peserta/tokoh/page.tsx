import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { TokohScreen, TokohSkeleton } from "@/components/main-wam/peserta/tokoh/TokohScreen";
import { sampleTokoh } from "@/lib/main-wam/sample-tokoh";
import { mainWamPath } from "@/lib/routes";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** Kartu tokoh with sample data (dev-preview): ?status=memuat|kosong|tanpa-kartuku (the viewer has no card yet). */
export default async function PreviewTokoh({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  return <Frame path={mainWamPath.characters} now={previewTime({ waktu: "pemaparan" })} lang={previewLang(params)}>
    {params.status === "memuat" ? <TokohSkeleton /> : <TokohScreen entries={params.status === "kosong" ? [] : sampleTokoh().filter(entry => params.status !== "tanpa-kartuku" || !entry.me)} sample />}
  </Frame>;
}
