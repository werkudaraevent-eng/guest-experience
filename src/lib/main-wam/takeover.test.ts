import { describe, expect, it } from "vitest";
import {
  activeMainWamBase,
  isTakeoverActive,
  localizeMainWamHref,
  resolveWamTakeoverAction,
  rewriteNextUrlForTakeover,
  toActiveMainWamHref,
} from "./takeover";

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
    for (const pra of ["/wam/book", "/wam/book/new", "/wam/timeline", "/wam/documents", "/wam/manage/people", "/wam/sessions/s1"]) {
      expect(resolveWamTakeoverAction(pra, "?x=1", true), pra).toEqual({ kind: "redirect", destination: "/wam" });
    }

    expect(resolveWamTakeoverAction("/wam2026", "", true)).toEqual({ kind: "redirect", destination: "/wam" });
    expect(resolveWamTakeoverAction("/wam2026/momen/galeri", "?tab=ditandai", true)).toEqual({ kind: "redirect", destination: "/wam/momen/galeri?tab=ditandai" });
    expect(resolveWamTakeoverAction("/wam2026/opengraph-image", "", true)).toEqual({ kind: "next" });
    expect(resolveWamTakeoverAction("/wam2026/fotografer/fg_test", "", true)).toEqual({ kind: "next" });
    expect(resolveWamTakeoverAction("/wam/fotografer/fg_test", "", true)).toEqual({ kind: "rewrite", destination: "/fotografer/fg_test" });

    for (const shared of ["/wam/login", "/wam/forgot-password", "/wam/reset-password", "/wam/new-password", "/wam/manifest.webmanifest", "/wam/opengraph-image", "/wam/sw.js", "/wam/icon-192.png", "/wam/kuesioner", "/wam/survei-wam/jawaban"]) {
      expect(resolveWamTakeoverAction(shared, "", true), shared).toEqual({ kind: "next" });
    }
  });
});
