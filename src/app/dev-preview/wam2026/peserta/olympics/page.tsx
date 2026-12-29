import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { OlympicsResultsScreen } from "@/components/main-wam/peserta/olympics/OlympicsResultsScreen";
import { olympicsResults } from "@/lib/main-wam/nilai";
import { mainWamPath } from "@/lib/routes";
import { olympicsSample } from "../../panitia/sample";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** Hasil WAM Olympics with sample data (dev-preview): two of three sports recorded; ?varian=kosong none, ?lang=en. */
export default async function PreviewOlympicsResults({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const { groups, sports } = olympicsSample(params.varian === "kosong" ? 0 : 2);
  return <Frame path={mainWamPath.olympicsResults} now={previewTime({ waktu: "pemaparan" })} lang={previewLang(params)}>
    <OlympicsResultsScreen initial={olympicsResults(groups, sports)} />
  </Frame>;
}
