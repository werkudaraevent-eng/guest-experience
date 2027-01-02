import { MAIN_WAM_PATH, mainWamPath } from "@/lib/routes";
import type { FieldView } from "./access";
import { t, type Lang } from "./i18n";
import { EVENT_NAME } from "./olympics-session";
import { isRecapGame, RECAP_TITLES } from "./rekap";
import { toActiveMainWamHref } from "./takeover";

/*
 * What Main WAM's frame draws for a screen, from its address alone (SPEC §1.2), so the bars in the
 * shared layout never wait for the page: the lit tab, the level, and for a detail or task screen its
 * back target and title. The shell (UI kit, src/components/main-wam/shell) reads this on the client
 * with usePathname; every screen of every area is listed here now (KONTRAK §5), so no agent edits it.
 *
 * Levels:
 *   akar    tab root (Beranda, Agenda, Momen, Saya, Lapangan or Monitoring, and Unggah for a Navigator WAM): top bar (Beranda: greeting and
 *           bell), the bottom bar. Only a tab root draws the bottom bar.
 *   detail  a page opened from somewhere (revisi 24 Nov): back arrow and title, no bottom bar (its tab is
 *           kept only as the screen's family).
 *   tugas   a form, the camera, a result: close (x) or no top bar, no bottom bar.
 * `camera`: the camera (U01–U05) only. It draws its own bar and controls, so the frame draws no bars; it follows
 * the app's theme like every screen (only the live picture is natural). `back.href` is the fallback when there is no
 * history to go back to (opened from a notification or a QR).
 */

export const MAIN_WAM_TABS = ["beranda", "agenda", "momen", "saya", "unggah", "panitia"] as const;
export type MainWamTab = (typeof MAIN_WAM_TABS)[number];
export type MainWamLevel = "akar" | "detail" | "tugas";
/** `title` "" = a bar without a title (revisi 16 Nov "Kepala tanpa judul"); `label` then names the screen for screen readers. */
export type MainWamScreen = { tab: MainWamTab | null; level: MainWamLevel; title: string; /** A small capital label over a tab-root title ("MOMEN" over "TERBARU"). */ eyebrow?: string; label?: string; back?: { href: string; title: string }; camera?: boolean };

type TabIcon = "house" | "calendar-days" | "images" | "user-round" | "image-up" | "clipboard-list";
type TabDef = { key: MainWamTab; label: string; href: string; icon: TabIcon };
/** The four tabs everyone has, in order: label, address and the Lucide icon name (SPEC §0.3). */
export const mainWamTabs: TabDef[] = [
  { key: "beranda", label: "Beranda", href: mainWamPath.home, icon: "house" },
  { key: "agenda", label: "Agenda", href: mainWamPath.agenda(), icon: "calendar-days" },
  { key: "momen", label: "Momen", href: mainWamPath.moments(), icon: "images" },
  { key: "saya", label: "Saya", href: mainWamPath.me, icon: "user-round" },
];

/** The fifth tab, at the right end after Saya: Monitoring for Panitia WAM, Lapangan for a Navigator WAM (fieldViewOf, access.ts). */
export const mainWamCommitteeTab: TabDef = { key: "panitia", label: "Lapangan", href: mainWamPath.committee, icon: "clipboard-list" };
/**
 * Navigator WAM only (owner, 27 Dec 2026: uploading photos needs its own menu, easy to find). Before Lapangan, which stays at
 * the right end. Monitoring has no room for a sixth and keeps it as a tile in its hub.
 */
export const mainWamUploadTab: TabDef = { key: "unggah", label: "Unggah", href: mainWamPath.teamGallery, icon: "image-up" };
/** The tabs the bar draws: the four, plus those of whoever runs the event. */
export const mainWamTabsFor = (field: FieldView | null): TabDef[] => (field ? [...mainWamTabs, ...(field === "lapangan" ? [mainWamUploadTab] : []), { ...mainWamCommitteeTab, label: field === "monitoring" ? "Monitoring" : "Lapangan" }] : mainWamTabs);

const strip = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);
const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);
const rest = (path: string, base: string) => (path.startsWith(`${base}/`) ? path.slice(base.length + 1) : "");


/**
 * The frame of a Main WAM address; null outside Main WAM (or for its sign-in page, which has no frame).
 * The titles of the participant screens follow `lang`; the panitia and BOD screens stay Indonesian.
 */
export function mainWamScreen(pathname: string, lang: Lang = "id", base: string = MAIN_WAM_PATH): MainWamScreen | null {
  const path = strip(pathname);
  if (!under(path, base)) return null;
  const sub = rest(path, base);
  const useWamBase = base === "/wam";
  const href = (target: string) => toActiveMainWamHref(target, useWamBase);
  const say = (key: Parameters<typeof t>[1]) => t(lang, key);
  const home = { href: href(mainWamPath.home), title: say("screen.home") };
  const agenda = { href: href(mainWamPath.agenda()), title: say("screen.agenda") };
  const momen = { href: href(mainWamPath.moments()), title: say("screen.moments") };
  const saya = { href: href(mainWamPath.me), title: say("screen.me") };
  if (!sub) return { tab: "beranda", level: "akar", title: say("screen.home") };
  const [first, second, third, fourth] = sub.split("/");
  switch (first) {
    case "masuk": return null;
    case "jejak-karbon": return second === "saya"
      ? { tab: "saya", level: "detail", title: say("screen.carbon"), back: saya }
      : { tab: "beranda", level: "detail", title: say("screen.carbon"), back: home };
    // Peta sekitar hotel: a detail screen under Beranda (its card) or Saya (its row), like Jejak karbon.
    case "peta": return second === "saya"
      ? { tab: "saya", level: "detail", title: say("screen.map"), back: saya }
      : { tab: "beranda", level: "detail", title: say("screen.map"), back: home };
    case "misi":
      // Opened from Saya since its card left Beranda (owner, 27 Dec 2026), so back goes there.
      if (!second) return { tab: "saya", level: "detail", title: say("screen.missions"), back: saya };
      if (second === "peringkat") return { tab: "saya", level: "detail", title: say("screen.rank"), back: { href: href(mainWamPath.missions), title: say("screen.missions") } };
      // Panduan misi: how to do a mission and how points count, one page (owner, 25 Dec 2026).
      if (second === "poin") return { tab: "saya", level: "detail", title: say("poin.guide.title"), back: { href: href(mainWamPath.missions), title: say("screen.missions") } };
      return { tab: "saya", level: "tugas", title: say("screen.missionDo"), back: { href: href(mainWamPath.missions), title: say("screen.missions") } };
    case "mulai": return { tab: null, level: "tugas", title: say("screen.notifications") };
    case "notifikasi": return { tab: "beranda", level: "detail", title: say("screen.notifications"), back: home };
    // Pilihan peserta (21c): the list, and one choice whose own title the screen draws (the address does not know it).
    case "pilihan": return second
      ? { tab: "beranda", level: "detail", title: "", label: say("pilihan.screen"), back: { href: href(mainWamPath.choices), title: say("pilihan.screen") } }
      : { tab: "beranda", level: "detail", title: say("pilihan.screen"), back: home };
    case "makan": return { tab: "beranda", level: "detail", title: say("makan.screen"), back: home };
    // P04 Detail sesi is a bottom sheet over Agenda (the sheet has its own title and close button), so the frame behind it is Agenda's own.
    case "agenda": return { tab: "agenda", level: "akar", title: say("screen.agenda") };
    case "momen":
      if (!second) return { tab: "momen", level: "akar", title: say("screen.moments") };
      if (second === "instan") return { tab: "momen", level: "detail", title: "Instan", back: momen };
      if (second === "kamera") return { tab: "momen", level: "tugas", title: say("screen.camera"), back: momen, camera: true };
      if (second === "galeri") return { tab: "momen", level: "detail", title: say("screen.gallery"), back: momen };
      // Mozaik is opened from Galeri (Momen's bar: Galeri and Posting only).
      if (second === "mozaik") return { tab: "momen", level: "detail", title: say("screen.mosaic"), back: { href: href(mainWamPath.gallery()), title: say("screen.gallery") } };
      return { tab: "momen", level: "detail", title: say("screen.moments"), back: momen };
    case "saya": {
      if (!second) return { tab: "saya", level: "akar", title: say("screen.me") };
      const titles: Record<string, string> = { kamar: say("screen.room"), perjalanan: say("screen.travel"), panduan: say("screen.guides"), pengaturan: say("screen.settings"), bantuan: say("screen.help"), kelompok: "Kelompokku", poin: say("screen.points") };
      // Panduan Jejak karbon is a topic of the app itself, opened from Jejak karbon too, so the bar names it.
      if (second === "panduan" && third) return { tab: "saya", level: "detail", title: third === "jejak-karbon" ? say("karbonGuide.title") : say("screen.guides"), back: { href: href(mainWamPath.help), title: say("screen.help") } };
      if (second === "kelompok" && third === "poin") return { tab: "saya", level: "detail", title: say("poin.tim.title"), back: { href: href(mainWamPath.help), title: say("screen.help") } };
      return { tab: "saya", level: "detail", title: titles[second] ?? say("screen.me"), back: saya };
    }
    case "kondisi-batu": return { tab: "saya", level: "detail", title: "Kondisi Batu", back: saya };
    // Dresscode dan bawaan: its row lives in Saya; Beranda's card and Detail sesi open it too (back goes where it came from).
    case "hotel": return { tab: "saya", level: "detail", title: say("hotel.screen"), back: saya };
    case "dresscode": return { tab: "saya", level: "detail", title: say("dresscode.screen"), back: saya };
    case "tokoh": return { tab: "saya", level: "detail", title: say("peserta.tokoh.title"), back: saya };
    case "pasar": return { tab: "agenda", level: "detail", title: say("pasar.title"), back: agenda };
    case "ai-lab": return { tab: "agenda", level: "detail", title: say("lab.title"), back: agenda };
    case "olympics": return { tab: "agenda", level: "detail", title: say("olympics.title"), back: agenda };
    case "selamat-datang": return { tab: "beranda", level: "detail", title: "Kartu untukmu", back: home };
    case "award-night": return { tab: "beranda", level: "detail", title: "Undangan Awarding Night", back: home };
    case "klasemen": return { tab: "saya", level: "detail", title: "Klasemen WAM", back: saya };
    case "wrapped": return { tab: "beranda", level: "tugas", title: "WAM Wrapped", back: home };
    case "game": {
      const gameTitles: Record<string, string> = {
        "guess-the-spot": "Games on Board",
        "night-bingo": "BNS Bingo Thriller",
        karaoke: "Werkudara Got Talent: Karaoke Night",
        wahana: "Jatim Park Time Bank Race",
        vote: "Vote",
      };
      const gameTitle = gameTitles[second ?? ""] ?? "Game";
      if (second && third === "live") return { tab: "agenda", level: "detail", title: `${gameTitle} live`, back: { href: href(mainWamPath.game(second)), title: gameTitle } };
      if (second && third === "rekap") return { tab: "agenda", level: "detail", title: isRecapGame(second) ? `Rekap ${RECAP_TITLES[second]}` : "Rekap", back: agenda };
      return { tab: "agenda", level: "detail", title: gameTitle, back: agenda };
    }
    case "intern":
      return { tab: "beranda", level: "detail", title: say("screen.home"), back: home };
    case "navigator": {
      const navigatorTitles: Record<string, string> = { cemilan: say("navigator.screen.snacks"), karbon: say("navigator.screen.carbon") };
      return { tab: "beranda", level: "detail", title: navigatorTitles[second ?? ""] ?? say("screen.home"), back: home };
    }
    case "bod": {
      if (!second) return { tab: "saya", level: "detail", title: "Beranda BOD", back: saya };
      return { tab: "saya", level: "detail", title: "Data BOD", back: { href: href("/wam2026/bod"), title: "Beranda BOD" } };
    }
    // The panitia hub is the root of the fifth tab; its tools are details of it (back goes to the hub).
    case "kelola": {
      const hub = { href: href(mainWamPath.committee), title: say("screen.committee") };
      if (!second) return { tab: "panitia", level: "akar", title: say("screen.committee") };
      if (second === "pengumuman") return { tab: "panitia", level: "tugas", title: "Pengumuman baru", back: hub };
      if (second === "pilihan" && third && fourth === "atur") return { tab: "panitia", level: "tugas", title: "Atur kuota", back: { href: href(mainWamPath.choiceManage(third)), title: "Hasil pilihan" } };
      if (second === "pilihan") return third
        ? { tab: "panitia", level: "detail", title: "Hasil pilihan", back: { href: href(mainWamPath.choicesManage), title: "Hasil pilihan" } }
        : { tab: "panitia", level: "detail", title: "Hasil pilihan", back: hub };
      if (second === "absen" && third === "tablet") return { tab: "panitia", level: "tugas", title: say("tablet.title"), back: { href: href(mainWamPath.attendanceManual()), title: "Absen sesi" }, camera: true };
      if (second === "absen" && third === "atur") return { tab: "panitia", level: "detail", title: "Atur absen per sesi", back: { href: href(mainWamPath.attendanceManual()), title: "Absen sesi" } };
      if (second === "game") {
        if (!third) return { tab: "panitia", level: "detail", title: "Lihat live", back: hub };
        if (third === "olympics" && fourth && fourth !== "hasil") return { tab: "panitia", level: "detail", title: "Pertandingan", back: { href: href(mainWamPath.gameControl("olympics")), title: EVENT_NAME } };
        // The same names the game has everywhere else in the app, so nobody has to match two names on the spot.
        const ctrlTitles: Record<string, string> = {
          gts: "Games on Board",
          bingo: "BNS Bingo Thriller",
          karaoke: "Werkudara Got Talent: Karaoke Night",
          wahana: "Jatim Park Time Bank Race",
          vote: "Vote",
          misi: "Foto misi",
          olympics: EVENT_NAME,
          "ai-lab": "AI Lab",
          "award-night": "Kendali Awarding Night",
        };
        if (fourth === "hasil") return { tab: "panitia", level: "detail", title: "Hasil dan rekap", back: { href: href(mainWamPath.gameControl(third)), title: ctrlTitles[third] ?? "Game" } };
        return { tab: "panitia", level: "detail", title: ctrlTitles[third] ?? say("screen.committee"), back: hub };
      }
      if (second === "galeri") return { tab: "unggah", level: "detail", title: "Unggah ke Galeri", back: hub };
      if (second === "titik" && third) return { tab: "panitia", level: "detail", title: "Rekap absen", back: { href: href(mainWamPath.gatherManage), title: "Titik kumpul" } };
      const titles: Record<string, string> = { rundown: "Rundown live", absen: "Absen sesi", moderasi: "Moderasi Momen", kelompok: "Kelompok", karbon: "Jejak karbon", nilai: "Nilai manual", kunci: "Kunci game", titik: "Titik kumpul" };
      return { tab: "panitia", level: "detail", title: titles[second] ?? say("screen.committee"), back: hub };
    }
    case "absen": return { tab: "agenda", level: "tugas", title: say("screen.checkIn"), back: agenda };
    case "silent-meeting": return { tab: "agenda", level: "tugas", title: say("screen.silent"), back: agenda };
    // Kuis live: the game and the MC's control are tasks (no bottom bar: the game takes the screen).
    case "kuis": return second && third === "kendali"
      ? { tab: "beranda", level: "tugas", title: say("screen.quizControl"), back: home }
      : { tab: "beranda", level: "tugas", title: say("screen.quiz"), back: home };
    case "awarding": return second
      ? { tab: "beranda", level: "tugas", title: say("screen.pickNominee"), back: { href: href(mainWamPath.awards), title: say("screen.awarding") } }
      : { tab: "beranda", level: "detail", title: say("screen.awarding"), back: home };
  }
  return { tab: null, level: "detail", title: say("screen.fallback"), back: home };
}

/** The same frame for this person: Unggah ke Galeri is a tab root where it has its own tab (Navigator WAM), a tool of the hub elsewhere. */
export const mainWamScreenFor = (screen: MainWamScreen | null, field: FieldView | null): MainWamScreen | null =>
  (screen?.tab === "unggah" && field === "lapangan" ? { ...screen, level: "akar", back: undefined } : screen);

/** Whether the bottom bar shows on this screen: the tab roots only (revisi 24 Nov: every page opened from one hides it; a tab root has no back arrow, a page has). */
export const showsBottomBar = (screen: MainWamScreen | null) => !!screen && screen.level === "akar";
/** A session's own address (Detail sesi, /agenda/<id>): a sheet, over whichever screen was open (the address alone does not say which). */
export const isSessionSheetPath = (pathname: string, base: string = MAIN_WAM_PATH) => {
  const path = strip(pathname);
  const agendaBase = `${strip(base)}/agenda`;
  return under(path, agendaBase) && rest(path, agendaBase).length > 0 && !rest(path, agendaBase).includes("/");
};
/** The bell is on Beranda's root only (SPEC revisi 16 Nov). */
export const showsBell = (screen: MainWamScreen | null) => screen?.tab === "beranda" && screen.level === "akar";
