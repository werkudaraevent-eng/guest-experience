import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { reservedSlugs } from "@/lib/pra-wam/questionnaire";
import { praWamPath } from "@/lib/routes";
import {
  activeMainWamBase,
  isTakeoverActive,
  localizeMainWamHref,
  MAIN_WAM_SEGMENTS,
  PASSTHROUGH_WAM_SEGMENTS,
  PRA_WAM_ONLY_SEGMENTS,
  resolveWamTakeoverAction,
  rewriteNextUrlForTakeover,
  toActiveMainWamHref,
} from "./takeover";

/** The first address part of every folder under `dir` that holds a page; route groups are looked into, parallel slots and [params] are not. */
function pageSegments(dir: string): string[] {
  const holdsPage = (at: string): boolean => readdirSync(at).some(name => /^(?:page\.tsx|route\.ts)$/.test(name) || (statSync(join(at, name)).isDirectory() && holdsPage(join(at, name))));
  return readdirSync(dir).flatMap(name => {
    const at = join(dir, name);
    if (!statSync(at).isDirectory() || /^[@[]/.test(name)) return [];
    if (name.startsWith("(")) return pageSegments(at);
    return holdsPage(at) ? [name] : [];
  }).sort();
}
const WAM = join(process.cwd(), "src/app/wam");

describe("every page is known to the takeover (30 Des 2026: 15 new folders were not, and fell through to the questionnaire)", () => {
  const main = pageSegments(join(WAM, "acara"));

  it("every WAM 2026 folder opens at /wam, and no listed one is gone", () => {
    expect([...MAIN_WAM_SEGMENTS].sort()).toEqual(main);
    for (const segment of main) {
      expect(resolveWamTakeoverAction(`/wam/${segment}/x`, "?a=1", true), segment).toEqual({ kind: "rewrite", destination: `/wam/acara/${segment}/x?a=1` });
      expect(resolveWamTakeoverAction(`/wam2026/${segment}`, "", true), segment).toEqual({ kind: "redirect", destination: `/wam/${segment}` });
      expect(rewriteNextUrlForTakeover(`/wam/${segment}`), segment).toBe(`/wam/acara/${segment}`);
    }
  });

  it("every Pra WAM folder is either taken over, closed or kept on purpose", () => {
    const known = new Set<string>([...MAIN_WAM_SEGMENTS, ...PRA_WAM_ONLY_SEGMENTS, ...PASSTHROUGH_WAM_SEGMENTS]);
    expect(pageSegments(WAM).filter(segment => !known.has(segment))).toEqual([]);
    for (const segment of PRA_WAM_ONLY_SEGMENTS) expect(existsSync(join(WAM, "(app)", segment)), segment).toBe(true);
  });

  it("no questionnaire can take an address of either app", () => {
    for (const segment of [...MAIN_WAM_SEGMENTS, ...PRA_WAM_ONLY_SEGMENTS, ...PASSTHROUGH_WAM_SEGMENTS]) expect(reservedSlugs, segment).toContain(segment);
  });
});

describe("WAM 2026 runtime takeover of /wam", () => {
  it("activates only when shown in Journey, mode semua, and replacePraWam is true", () => {
    expect(isTakeoverActive({ shown: true, mode: "semua", replacePraWam: true })).toBe(true);
    expect(isTakeoverActive({ shown: false, mode: "semua", replacePraWam: true })).toBe(false);
    expect(isTakeoverActive({ shown: true, mode: "uji", replacePraWam: true })).toBe(false);
    expect(isTakeoverActive({ shown: true, mode: "semua", replacePraWam: false })).toBe(false);
  });

  it("rewrites /wam2026 and /wam/acara links to /wam when active or when inside /wam", () => {
    expect(toActiveMainWamHref("/wam2026", true)).toBe("/wam");
    expect(toActiveMainWamHref("/wam2026/agenda?hari=2#isi", true)).toBe("/wam/agenda?hari=2#isi");
    expect(toActiveMainWamHref("/wam/acara/saya/kamar", true)).toBe("/wam/saya/kamar");
    expect(toActiveMainWamHref("/wam2026/agenda", false)).toBe("/wam2026/agenda");

    expect(activeMainWamBase("/wam")).toBe("/wam");
    expect(activeMainWamBase("/wam/momen")).toBe("/wam");
    expect(activeMainWamBase("/wam2026/momen")).toBe("/wam2026");
    expect(activeMainWamBase("/wam/acara/momen")).toBe("/wam2026");

    expect(localizeMainWamHref("/wam2026/notifikasi", "/wam/agenda")).toBe("/wam/notifikasi");
    expect(localizeMainWamHref("/wam2026/notifikasi", "/wam2026/agenda")).toBe("/wam2026/notifikasi");
  });

  it("normalizes Next.js next-url header for @sheet/(.)agenda/[id] interception under /wam", () => {
    expect(rewriteNextUrlForTakeover("/wam")).toBe("/wam/acara");
    expect(rewriteNextUrlForTakeover("/wam/")).toBe("/wam/acara");
    expect(rewriteNextUrlForTakeover("/wam/agenda")).toBe("/wam/acara/agenda");
    expect(rewriteNextUrlForTakeover("https://journey.local/wam/notifikasi")).toBe("/wam/acara/notifikasi");
    expect(rewriteNextUrlForTakeover("/wam/book")).toBeNull();
    expect(rewriteNextUrlForTakeover("/wam2026/agenda")).toBeNull();
  });

  it("passes everything through when takeover is off", () => {
    for (const path of ["/wam", "/wam/book", "/wam2026", "/wam2026/agenda"]) {
      expect(resolveWamTakeoverAction(path, "", false)).toEqual({ kind: "next" });
    }
  });

  it("serves WAM 2026 at /wam, hides Pra WAM pages, redirects /wam2026 -> /wam, and keeps shared routes", () => {
    expect(resolveWamTakeoverAction("/wam", "", true)).toEqual({ kind: "rewrite", destination: "/wam/acara" });
    expect(resolveWamTakeoverAction("/wam", "?versi=pra&tab=1", true)).toEqual({ kind: "redirect", destination: "/wam?tab=1" });
    expect(resolveWamTakeoverAction("/wam", "?versi=pra", true)).toEqual({ kind: "redirect", destination: "/wam" });

    expect(resolveWamTakeoverAction("/wam/agenda/s1", "?hari=2", true)).toEqual({ kind: "rewrite", destination: "/wam/acara/agenda/s1?hari=2" });
    expect(resolveWamTakeoverAction("/wam/peta/saya", "", true)).toEqual({ kind: "rewrite", destination: "/wam/acara/peta/saya" });
    expect(resolveWamTakeoverAction("/wam/masuk", "?next=%2Fwam", true)).toEqual({ kind: "rewrite", destination: "/wam/acara/masuk?next=%2Fwam" });
    expect(resolveWamTakeoverAction("/wam/jejak-karbon", "", true)).toEqual({ kind: "rewrite", destination: "/wam/acara/jejak-karbon" });

    expect(resolveWamTakeoverAction("/wam/notifications", "?tab=unread", true)).toEqual({ kind: "redirect", destination: "/wam/notifikasi?tab=unread" });
    expect(resolveWamTakeoverAction("/wam/settings", "", true)).toEqual({ kind: "redirect", destination: "/wam/saya/pengaturan" });
    for (const pra of ["/wam/timeline", "/wam/documents", "/wam/manage/people", "/wam/sessions/s1"]) {
      expect(resolveWamTakeoverAction(pra, "?x=1", true), pra).toEqual({ kind: "redirect", destination: "/wam" });
    }

    // Other apps' links keep a use: Hosting's Profil akun, Booking Ruangan's "Buka di WAM", a BOD's Akses MCP.
    expect(resolveWamTakeoverAction("/wam/account", "", true)).toEqual({ kind: "redirect", destination: "/wam/saya" });
    expect(resolveWamTakeoverAction("/wam/book", "?date=2027-01-11&booking=b1", true)).toEqual({ kind: "redirect", destination: "/booking/saya?booking=b1" });
    expect(resolveWamTakeoverAction("/wam/book/new", "?date=2027-01-11", true)).toEqual({ kind: "redirect", destination: "/booking/ruangan?date=2027-01-11" });
    expect(resolveWamTakeoverAction("/wam/settings", "?versi=pra", true)).toEqual({ kind: "next" });
    expect(praWamPath.mcp).toBe("/wam/settings?versi=pra#mcp");

    expect(resolveWamTakeoverAction("/wam2026", "", true)).toEqual({ kind: "redirect", destination: "/wam" });
    expect(resolveWamTakeoverAction("/wam2026/momen/galeri", "?tab=ditandai", true)).toEqual({ kind: "redirect", destination: "/wam/momen/galeri?tab=ditandai" });
    expect(resolveWamTakeoverAction("/wam2026/opengraph-image", "", true)).toEqual({ kind: "next" });
    expect(resolveWamTakeoverAction("/wam2026/fotografer/fg_test", "", true)).toEqual({ kind: "next" });
    expect(resolveWamTakeoverAction("/wam/fotografer/fg_test", "", true)).toEqual({ kind: "rewrite", destination: "/fotografer/fg_test" });

    for (const shared of ["/wam/login", "/wam/forgot-password", "/wam/reset-password", "/wam/new-password", "/wam/manifest.webmanifest", "/wam/opengraph-image", "/wam/sw.js", "/wam/icon-192.png", "/wam/kuesioner", "/wam/survei-wam/jawaban", "/wam/ukuran-kaos", "/wam/treelight"]) {
      expect(resolveWamTakeoverAction(shared, "", true), shared).toEqual({ kind: "next" });
    }
  });
});
