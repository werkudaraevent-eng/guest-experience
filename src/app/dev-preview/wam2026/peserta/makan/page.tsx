import { notFound } from "next/navigation";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { MealsHomeCard } from "@/components/main-wam/makan/MealsHomeCard";
import { MealsPage } from "@/components/main-wam/makan/MealsScreen";
import { ScreenContent } from "@/components/main-wam/shell";
import { parseLang, translator } from "@/lib/main-wam/i18n";
import { chooseAgain, knownPicks, MEALS, questionsOf, settleMenu, shownMenu, type MealsView } from "@/lib/main-wam/makan";
import { mainWamPath } from "@/lib/routes";

export const dynamic = "force-dynamic";

/** Vote menu makan (dev-preview, 404 in production): ?isi=0–3 days already saved, ?tutup=1, ?mati=1, ?menu=berubah (what was chosen on Day 1 is taken off), ?layar=beranda, ?bahasa=en. */
export default async function PreviewMakan({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const now = new Date("2026-12-30T10:00:00+07:00"), lang = parseLang(params.bahasa);
  const picks = Object.fromEntries(MEALS.slice(0, Number(params.isi ?? 0)).flatMap(meal => questionsOf(meal).map(question => [question.id, question.options[1].id])));
  const menu = params.menu !== "berubah" ? MEALS
    : settleMenu(MEALS, { ...MEALS[0], groups: MEALS[0].groups.map((group, index) => index ? group : { ...group, options: [group.options[0], { id: "o-baru", label: "Nasi Campur Telur" }] }) })!;
  const meals: MealsView = { closesAt: "2026-12-31T16:59:00Z", closed: params.tutup === "1", menu: shownMenu(menu), picks: knownPicks(menu, picks), again: chooseAgain(menu, picks, translator(lang)) };
  if (params.layar === "beranda") return <Frame path={mainWamPath.home} now={now} lang={lang}><ScreenContent><MealsHomeCard meals={meals} /></ScreenContent></Frame>;
  return <Frame path={mainWamPath.meals} now={now} lang={lang}><MealsPage meals={params.mati === "1" ? null : meals} /></Frame>;
}
