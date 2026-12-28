import { notFound } from "next/navigation";
// The frame (theme) first, so its reset comes before the screen's styles, as the app's layout does.
import { Frame } from "../Frame";
import { ChoiceHomeCard } from "@/components/main-wam/pilihan/ChoiceHomeCard";
import { ChoiceResultScreen } from "@/components/main-wam/pilihan/ChoiceResults";
import { ChoiceScreen } from "@/components/main-wam/pilihan/ChoiceScreen";
import { ScreenContent } from "@/components/main-wam/shell";
import { mainWamPath } from "@/lib/routes";
import { MENU, menuOf, resultOf, type Way } from "../../menu-kereta";

export const dynamic = "force-dynamic";

/**
 * Pilihan with photos: the menu on the train (dev-preview, 404 in production). ?arah=berangkat|pulang,
 * ?pilih=0–11 for an answer already saved, ?layar=beranda for Beranda's cards, ?layar=panitia for the result.
 */
export default async function PreviewPilihan({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const way: Way = params.arah === "pulang" ? "pulang" : "berangkat";
  const now = new Date("2026-12-30T10:00:00+07:00");
  const picked = params.pilih !== undefined && /^\d{1,2}$/.test(params.pilih) ? Number(params.pilih) : null;
  const id = MENU[way].id;
  if (params.layar === "beranda") return <Frame path={mainWamPath.home} now={now}><ScreenContent>{(["berangkat", "pulang"] as const).map(key => <ChoiceHomeCard key={key} choice={menuOf(key, null)} />)}</ScreenContent></Frame>;
  if (params.layar === "panitia") return <Frame path={mainWamPath.choiceManage(id)} peran="panitia" now={now}><ChoiceResultScreen result={resultOf(way)} now={now.toISOString()} /></Frame>;
  return <Frame path={mainWamPath.choice(id)} now={now}><ChoiceScreen choice={menuOf(way, picked)} /></Frame>;
}
