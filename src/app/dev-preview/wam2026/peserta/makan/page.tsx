import { notFound } from "next/navigation";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { MealsHomeCard } from "@/components/main-wam/makan/MealsHomeCard";
import { MealsPage } from "@/components/main-wam/makan/MealsScreen";
import { ScreenContent } from "@/components/main-wam/shell";
import { parseLang } from "@/lib/main-wam/i18n";
import { MEALS, type MealsView } from "@/lib/main-wam/makan";
import { mainWamPath } from "@/lib/routes";

export const dynamic = "force-dynamic";

/** Vote menu makan (dev-preview, 404 in production): ?isi=0–3 days already saved, ?tutup=1, ?mati=1, ?layar=beranda, ?bahasa=en. */
export default async function PreviewMakan({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const now = new Date("2026-12-30T10:00:00+07:00"), lang = parseLang(params.bahasa);
  const picks = Object.fromEntries(MEALS.slice(0, Number(params.isi ?? 0)).flatMap(meal => meal.groups.map(group => [group.id, group.options[1].id])));
  const meals: MealsView = { closesAt: "2026-12-31T16:59:00Z", closed: params.tutup === "1", picks };
  if (params.layar === "beranda") return <Frame path={mainWamPath.home} now={now} lang={lang}><ScreenContent><MealsHomeCard meals={meals} /></ScreenContent></Frame>;
  return <Frame path={mainWamPath.meals} now={now} lang={lang}><MealsPage meals={params.mati === "1" ? null : meals} /></Frame>;
}
