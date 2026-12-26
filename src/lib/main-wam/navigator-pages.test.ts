import { describe, expect, it } from "vitest";
import { mainWamPath } from "@/lib/routes";
import { closedToNavigator } from "./navigator-pages";

/* Navigator WAM (23 Dec 2026): which /wam2026 pages are closed to them. */

describe("closedToNavigator", () => {
  it("closes misi, klasemen, kelompok, Riwayat poin, the games, the quiz, Awarding, Award Night, Wrapped and the old intern page", () => {
    for (const here of [mainWamPath.missions, `${mainWamPath.missions}/`, mainWamPath.missionRank, mainWamPath.missionDo("abc"), "/wam2026/klasemen", "/wam2026/saya/kelompok",
      `${mainWamPath.pointHistory}?dari=saya`, "/wam2026/game/night-bingo", mainWamPath.quiz("q1"), mainWamPath.awards, mainWamPath.awardCategory("c1"), "/wam2026/award-night",
      "/wam2026/wrapped#akhir", "/wam2026/intern"]) expect(closedToNavigator(here), here).toBe(true);
  });

  it("keeps their own screens open, and a word that only starts the same (misi-x, kuisioner) is not closed", () => {
    for (const here of [mainWamPath.home, "/wam2026/", mainWamPath.agenda(), mainWamPath.moments(), mainWamPath.camera(), mainWamPath.me, mainWamPath.room, mainWamPath.carbon(),
      mainWamPath.navigatorSnacks, mainWamPath.navigatorCarbon, mainWamPath.quizControl("q1"), "/wam2026/misi-x", "/wam2026/kuisioner", "/wam/misi", "/misi"]) {
      expect(closedToNavigator(here), here).toBe(false);
    }
  });

  it("on Panitia WAM too: the big screen their controls link to opens, the games themselves stay closed", () => {
    expect(closedToNavigator(mainWamPath.gameLive("vote"))).toBe(true);
    expect(closedToNavigator(mainWamPath.gameLive("vote"), true)).toBe(false);
    for (const here of [mainWamPath.game("vote"), "/wam2026/klasemen", mainWamPath.missions]) expect(closedToNavigator(here, true), here).toBe(true);
    expect(closedToNavigator(mainWamPath.gameControl("vote"), true)).toBe(false);
  });
});
