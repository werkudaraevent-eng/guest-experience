import { describe, expect, it } from "vitest";
import { mainWamPath } from "@/lib/routes";
import { isSessionSheetPath, mainWamScreen, mainWamScreenFor, mainWamTabs, mainWamTabsFor, showsBell, showsBottomBar } from "./screen";

const at = (path: string) => mainWamScreen(path.split("?")[0]);

describe("Main WAM's frame, from the address alone", () => {
  it("Momen's root titles Momen with no eyebrow; other tab roots have none", () => {
    expect(at(mainWamPath.moments())).toMatchObject({ title: "Momen" });
    expect(at(mainWamPath.moments())?.eyebrow).toBeUndefined();
    expect(at(mainWamPath.agenda())?.eyebrow).toBeUndefined();
  });

  it("has four tabs, the same for every role", () => {
    expect(mainWamTabs.map(tab => [tab.key, tab.label, tab.href])).toEqual([
      ["beranda", "Beranda", "/wam2026"], ["agenda", "Agenda", "/wam2026/agenda"], ["momen", "Momen", "/wam2026/momen"], ["saya", "Saya", "/wam2026/saya"],
    ]);
  });

  it("adds Lapangan or Monitoring at the right end, after Saya, only for who has that view; Lapangan with Unggah before it", () => {
    const four = mainWamTabs.map(tab => [tab.key, tab.label, tab.href, tab.icon]);
    const tabs = (field: "lapangan" | "monitoring") => mainWamTabsFor(field).map(tab => [tab.key, tab.label, tab.href, tab.icon]);
    expect(mainWamTabsFor(null)).toEqual(mainWamTabs);
    expect(tabs("monitoring")).toEqual([...four, ["panitia", "Monitoring", "/wam2026/kelola", "clipboard-list"]]);
    expect(tabs("lapangan")).toEqual([...four, ["unggah", "Unggah", "/wam2026/kelola/galeri", "image-up"], ["panitia", "Lapangan", "/wam2026/kelola", "clipboard-list"]]);
  });

  it("draws Unggah ke Galeri as a tab root for a Navigator WAM, and as a tool of the hub for Panitia WAM", () => {
    const screen = at(mainWamPath.teamGallery);
    expect(mainWamScreenFor(screen, "lapangan")).toMatchObject({ tab: "unggah", level: "akar", title: "Unggah ke Galeri" });
    expect(showsBottomBar(mainWamScreenFor(screen, "lapangan"))).toBe(true);
    expect(mainWamScreenFor(screen, "monitoring")).toMatchObject({ level: "detail", back: { href: mainWamPath.committee } });
    expect(showsBottomBar(mainWamScreenFor(screen, "monitoring"))).toBe(false);
    // Every other tool of the hub stays a detail screen for a Navigator WAM too.
    expect(showsBottomBar(mainWamScreenFor(at(mainWamPath.moderation()), "lapangan"))).toBe(false);
  });

  it("draws the Panitia hub as the root of its tab, and every panitia tool under it with the tab lit and back to the hub", () => {
    expect(at(mainWamPath.committee)).toMatchObject({ tab: "panitia", level: "akar", title: "Panitia" });
    expect(mainWamScreen(mainWamPath.committee, "en")).toMatchObject({ tab: "panitia", title: "Committee" });
    expect(showsBottomBar(at(mainWamPath.committee))).toBe(true);
    expect(showsBell(at(mainWamPath.committee))).toBe(false);
    for (const [path, title] of [[mainWamPath.rundownLive(2), "Rundown live"], [mainWamPath.attendanceManual("s1"), "Absen sesi"], [mainWamPath.groupsManage, "Kelompok"], [mainWamPath.moderation("disembunyikan"), "Moderasi Momen"]] as const) {
      expect(at(path), path).toMatchObject({ tab: "panitia", level: "detail", title });
      expect(at(path)?.back?.href, path).toBe(mainWamPath.committee);
      expect(showsBottomBar(at(path)), path).toBe(false);
    }
    expect(at(mainWamPath.announce)).toMatchObject({ tab: "panitia", level: "tugas", back: { href: mainWamPath.committee } });
    expect(showsBottomBar(at(mainWamPath.announce))).toBe(false);
  });

  it("draws the tab roots with the bottom bar, the bell on Beranda only", () => {
    for (const [path, tab] of [[mainWamPath.home, "beranda"], [mainWamPath.agenda(), "agenda"], [mainWamPath.moments(), "momen"], [mainWamPath.me, "saya"]] as const) {
      expect(at(path)).toMatchObject({ tab, level: "akar" });
      expect(showsBottomBar(at(path))).toBe(true);
      expect(showsBell(at(path))).toBe(tab === "beranda");
    }
    // Momen follows the app's theme like every tab; only the camera is dark.
    expect(at(mainWamPath.moments())?.camera).toBeUndefined();
    expect(at(`${mainWamPath.home}/`)).toMatchObject({ tab: "beranda", level: "akar" });
  });

  it("drops the bottom bar on every detail screen (a page opened from a tab), which keeps its tab as a family and has a way back", () => {
    const cases: [string, string, string, string][] = [
      [mainWamPath.notifications, "beranda", "Notifikasi", mainWamPath.home],
      [mainWamPath.instan(), "momen", "Instan", mainWamPath.moments()],
      [mainWamPath.mosaic(), "momen", "Mozaik WAM 2026", mainWamPath.gallery()],
      [mainWamPath.gallery(), "momen", "Galeri", mainWamPath.moments()],
      [mainWamPath.gallery("ditandai"), "momen", "Galeri", mainWamPath.moments()],
      [mainWamPath.room, "saya", "Kamar", mainWamPath.me],
      [mainWamPath.characters, "saya", "Tokoh teman", mainWamPath.me],
      [mainWamPath.carbon(), "beranda", "Jejak karbon", mainWamPath.home],
      [mainWamPath.carbon("saya"), "saya", "Jejak karbon", mainWamPath.me],
      [mainWamPath.travel("pulang"), "saya", "Perjalanan", mainWamPath.me],
      [mainWamPath.guides, "saya", "Panduan", mainWamPath.me],
      [mainWamPath.guide("denah-venue"), "saya", "Panduan", mainWamPath.help],
      [mainWamPath.guide("jejak-karbon"), "saya", "Panduan Jejak karbon", mainWamPath.help],
      [mainWamPath.settings, "saya", "Pengaturan", mainWamPath.me],
      [mainWamPath.help, "saya", "Panduan dan bantuan", mainWamPath.me],
      [mainWamPath.rundownLive(2), "panitia", "Rundown live", mainWamPath.committee],
      [mainWamPath.attendanceManual("s1"), "panitia", "Absen sesi", mainWamPath.committee],
      [mainWamPath.groupsManage, "panitia", "Kelompok", mainWamPath.committee],
      [mainWamPath.moderation("disembunyikan"), "panitia", "Moderasi Momen", mainWamPath.committee],
      [mainWamPath.awards, "beranda", "Awarding", mainWamPath.home],
    ];
    for (const [path, tab, title, back] of cases) {
      const screen = at(path);
      expect(screen, path).toMatchObject({ tab, level: "detail", title });
      expect(screen?.back?.href, path).toBe(back);
      expect(showsBottomBar(screen), path).toBe(false);
      expect(showsBell(screen), path).toBe(false);
    }
  });

  it("shows the bottom bar on the tab roots alone, and the bell on Beranda's root alone, for every address the app has", () => {
    const addresses = [mainWamPath.home, mainWamPath.agenda(), mainWamPath.agenda(2), mainWamPath.agendaPrep(3), mainWamPath.moments(), mainWamPath.me, mainWamPath.committee,
      mainWamPath.notifications, mainWamPath.missions, mainWamPath.instan(), mainWamPath.mosaic(), mainWamPath.gallery(), mainWamPath.camera(), mainWamPath.room, mainWamPath.travel("pulang"), mainWamPath.guides, mainWamPath.guide("denah-venue"),
      mainWamPath.settings, mainWamPath.help, mainWamPath.carbon(), mainWamPath.carbon("saya"), mainWamPath.awards, mainWamPath.scan, mainWamPath.silentMeeting(), mainWamPath.rundownLive(2), mainWamPath.announce];
    const roots = new Set([mainWamPath.home, mainWamPath.agenda(), mainWamPath.agenda(2), mainWamPath.agendaPrep(3), mainWamPath.moments(), mainWamPath.me, mainWamPath.committee]);
    for (const path of addresses) {
      expect(showsBottomBar(at(path)), path).toBe(roots.has(path));
      expect(showsBell(at(path)), path).toBe(path === mainWamPath.home);
    }
  });

  it("knows a session's own address (the sheet), and no other", () => {
    expect(isSessionSheetPath(mainWamPath.session("s-1"))).toBe(true);
    expect(isSessionSheetPath(`${mainWamPath.session("s-1")}/`)).toBe(true);
    for (const path of [mainWamPath.agenda(), mainWamPath.agenda(2), mainWamPath.agendaPrep(3), mainWamPath.home, mainWamPath.moments(), `${mainWamPath.session("s-1")}/x`]) expect(isSessionSheetPath(path), path).toBe(false);
  });

  it("draws Agenda's own frame behind Detail sesi, which is a sheet over it (P04)", () => {
    expect(at(mainWamPath.session("s1"))).toMatchObject({ tab: "agenda", level: "akar", title: "Agenda" });
    expect(at(mainWamPath.agendaPrep(3))).toMatchObject({ tab: "agenda", level: "akar" });
  });

  it("Lihat live goes back to its own game", () => {
    expect(mainWamScreen(mainWamPath.gameLive("vote"))).toMatchObject({ tab: "agenda", level: "detail", title: "Vote live", back: { href: mainWamPath.game("vote"), title: "Vote" } });
  });

  it("drops the bottom bar on task screens (camera, scan, forms)", () => {
    for (const path of [mainWamPath.camera(), mainWamPath.scan, mainWamPath.checkIn("tok"), mainWamPath.silentMeeting(), mainWamPath.awardCategory("c1"), mainWamPath.announce, mainWamPath.onboarding]) {
      expect(at(path)?.level, path).toBe("tugas");
      expect(showsBottomBar(at(path)), path).toBe(false);
    }
    expect(at(mainWamPath.camera())?.camera).toBe(true);
    expect(at(mainWamPath.scan)?.camera).toBeUndefined();
  });

  it("Absen mode tablet draws no bars at all (full screen, the camera is the screen), and Absen sesi keeps its own", () => {
    expect(at(mainWamPath.attendanceTablet())).toMatchObject({ tab: "panitia", level: "tugas", camera: true, back: { href: mainWamPath.attendanceManual() } });
    expect(at(mainWamPath.attendanceTablet("s1"))?.camera).toBe(true);
    expect(showsBottomBar(at(mainWamPath.attendanceTablet()))).toBe(false);
    expect(at(mainWamPath.attendanceManual())).toMatchObject({ level: "detail", title: "Absen sesi" });
    expect(at(mainWamPath.attendanceManual())?.camera).toBeUndefined();
  });

  it("draws no frame outside Main WAM, or on its sign-in page", () => {
    expect(mainWamScreen("/wam")).toBeNull();
    expect(mainWamScreen("/wam/agenda")).toBeNull();
    expect(mainWamScreen("/wam2026x")).toBeNull();
    expect(at(mainWamPath.login("/wam2026"))).toBeNull();
  });

  it("supports /wam as base when Pra WAM replacement is active, localizing back links to /wam", () => {
    expect(mainWamScreen("/wam", "id", "/wam")).toMatchObject({ tab: "beranda", level: "akar", title: "Beranda" });
    expect(mainWamScreen("/wam/agenda", "id", "/wam")).toMatchObject({ tab: "agenda", level: "akar", title: "Agenda" });
    expect(mainWamScreen("/wam/notifikasi", "id", "/wam")).toMatchObject({ tab: "beranda", level: "detail", back: { href: "/wam" } });
    expect(mainWamScreen("/wam/saya/kamar", "id", "/wam")).toMatchObject({ tab: "saya", level: "detail", back: { href: "/wam/saya" } });
    expect(mainWamScreen("/wam/kelola/absen/tablet", "id", "/wam")).toMatchObject({ tab: "panitia", level: "tugas", camera: true, back: { href: "/wam/kelola/absen" } });
    expect(mainWamScreen("/wam/masuk", "id", "/wam")).toBeNull();
    expect(isSessionSheetPath("/wam/agenda/s1", "/wam")).toBe(true);
    expect(isSessionSheetPath("/wam/agenda", "/wam")).toBe(false);
  });
});
