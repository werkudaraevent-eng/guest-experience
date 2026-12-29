import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { OlympicsResultsScreen } from "@/components/main-wam/peserta/olympics/OlympicsResultsScreen";
import { olympicsResults } from "@/lib/main-wam/nilai";
import { mainWamPath } from "@/lib/routes";
import { matchesSample, olympicsSample } from "../../panitia/sample";
import { previewTime } from "../sample";

export const dynamic = "force-dynamic";

/** Gelanggang Nusantara with sample data (dev-preview): badminton over, basket being played; ?varian=kosong none, ?lang=en. */
export default async function PreviewOlympicsResults({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const { groups, sports, now } = params.varian === "kosong" ? olympicsSample(0) : matchesSample(new Date().getTime());
  return <Frame path={mainWamPath.olympicsResults} now={previewTime({ waktu: "pemaparan" })} lang={previewLang(params)}>
    <OlympicsResultsScreen initial={{ ...olympicsResults(groups, sports), now }} />
  </Frame>;
}
