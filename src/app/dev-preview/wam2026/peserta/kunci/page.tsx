import { notFound } from "next/navigation";
import { previewLang } from "@/components/main-wam/dev/lang";
import { GameGuideScreen } from "@/components/main-wam/game/kunci/GameGuideScreen";
import { RecapScreen, RecapWaiting } from "@/components/main-wam/game/rekap/RecapScreen";
import { LockPanel } from "@/components/main-wam/panitia/LockPanel";
import { ScreenContent } from "@/components/main-wam/shell";
import { gameLock, LOCK_GAMES, sampleLocks } from "@/lib/main-wam/kunci";
import { isRecapGame, RECAP_TITLES } from "@/lib/main-wam/rekap";
import { sampleRecapView } from "@/lib/main-wam/rekap-sample";
import { mainWamPath } from "@/lib/routes";
import { Frame } from "../Frame";

export const dynamic = "force-dynamic";

/** The locked games (404 in production): ?g=guess-the-spot|karaoke|night-bingo|wahana|vote|misi|kuis, &kunci=1 when the panitia locked it; ?g=panel: Kunci game as the panitia see it, &latihan=1 with a practice going on; ?g=<a game with a recap>&rekap=1|tunggu: its recap, or the page before it is told. */
export default async function PreviewLocks({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const now = new Date("2027-01-05T08:00:00+07:00");
  const game = LOCK_GAMES.find(key => key === (params.g ?? "guess-the-spot"));
  if (params.rekap !== undefined && isRecapGame(params.g)) return <Frame path={mainWamPath.gameRecap(params.g)} now={now} lang={previewLang(params)}>{params.rekap === "tunggu" ? <RecapWaiting title={RECAP_TITLES[params.g]} /> : <RecapScreen view={sampleRecapView(params.g)} />}</Frame>;
  if (!game && params.g !== "panel") notFound();
  const lock = game && gameLock(game, {
    hours: sampleLocks().find(item => item.game === game)!.hours, now: now.getTime(), trial: false,
    press: params.kunci || game === "misi" ? { state: "kunci", at: now.toISOString() } : null,
  });
  return <Frame path={game === "misi" ? mainWamPath.missions : game === "kuis" ? mainWamPath.quiz("contoh") : game ? mainWamPath.game(game) : mainWamPath.locksManage} now={now} lang={previewLang(params)}>
    {lock ? <GameGuideScreen lock={lock} /> : <ScreenContent><LockPanel initial={sampleLocks().map(item => (params.latihan && item.game === "vote" ? { ...item, practice: { at: now.toISOString(), until: "2027-01-05T17:30:00+07:00" } } : item))} testing={false} preview /></ScreenContent>}
  </Frame>;
}
