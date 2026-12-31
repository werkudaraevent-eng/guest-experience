import { bookingPath } from "@/lib/routes";
import type { MainWamMode } from "./types";

/*
 * Pure routing helpers for replacing Pra WAM at /wam with WAM 2026 at runtime.
 * Kept free of "server-only" so src/proxy.ts, server modules, and client shells share one truth.
 */

/** Every folder of src/app/wam/acara with a page. A new one is added here and to reservedSlugs (questionnaire.ts); takeover.test.ts reads the folders and fails until it is. */
export const MAIN_WAM_SEGMENTS = [
  "masuk",
  "mulai",
  "notifikasi",
  "agenda",
  "momen",
  "misi",
  "peta",
  "saya",
  "kelola",
  "absen",
  "kuis",
  "awarding",
  "silent-meeting",
  "jejak-karbon",
  "ai-lab",
  "award-night",
  "bod",
  "dresscode",
  "hotel",
  "game",
  "intern",
  "klasemen",
  "kondisi-batu",
  "makan",
  "navigator",
  "olympics",
  "pasar",
  "pilihan",
  "selamat-datang",
  "tokoh",
  "wrapped",
] as const;

export const PRA_WAM_ONLY_SEGMENTS = [
  "about",
  "account",
  "analitik",
  "book",
  "check-in",
  "documents",
  "hod",
  "manage",
  "notifications",
  "rekan",
  "sessions",
  "settings",
  "timeline",
] as const;

/** Addresses served as they are while taken over. */
export const PASSTHROUGH_WAM_SEGMENTS: ReadonlySet<string> = new Set([
  "acara",
  "login",
  "forgot-password",
  "reset-password",
  "new-password",
  "manifest.webmanifest",
  "opengraph-image",
  // Pra WAM pages with no counterpart in WAM 2026 that people still need by their own link: the shirt size and Christmas Tree Lighting.
  "ukuran-kaos",
  "treelight",
]);

const MAIN_WAM_SEGMENT_SET = new Set<string>(MAIN_WAM_SEGMENTS);
const PRA_WAM_ONLY_SEGMENT_SET = new Set<string>(PRA_WAM_ONLY_SEGMENTS);
const FILE_EXT = /\.[a-z0-9]+$/i;

export function isTakeoverActive(input: { shown: boolean; mode: MainWamMode; replacePraWam?: boolean }): boolean {
  return input.shown && input.mode === "semua" && input.replacePraWam === true;
}

/** Which base address the current URL lives under: `/wam` (when taken over) or `/wam2026`. */
export function activeMainWamBase(pathname: string | null | undefined): "/wam" | "/wam2026" {
  if (!pathname) return "/wam2026";
  if (pathname === "/wam" || (pathname.startsWith("/wam/") && !pathname.startsWith("/wam/acara"))) return "/wam";
  return "/wam2026";
}

/** Convert `/wam2026...` or `/wam/acara...` to `/wam...` when Pra WAM replacement is active. */
export function toActiveMainWamHref(href: string, takeover: boolean): string {
  if (!takeover) return href;
  return href.replace(/^\/(?:wam2026|wam\/acara)(?=$|[/?#])/, "/wam");
}

/** Localize a `mainWamPath.*` href to match the current shell address (`/wam` vs `/wam2026`). */
export function localizeMainWamHref(href: string, currentPathname: string | null | undefined): string {
  return toActiveMainWamHref(href, activeMainWamBase(currentPathname) === "/wam");
}

/**
 * Normalize Next's `next-url` header when /wam is serving /wam/acara, so @sheet/(.)agenda/[id]
 * intercepting routes (whose `has: [{ key: "next-url", value: "/wam/acara(?:/.*)?" }]`) still match.
 */
export function rewriteNextUrlForTakeover(nextUrlHeader: string | null): string | null {
  if (!nextUrlHeader) return null;
  let pathname = nextUrlHeader;
  if (nextUrlHeader.startsWith("http://") || nextUrlHeader.startsWith("https://")) {
    try { pathname = new URL(nextUrlHeader).pathname; } catch { return null; }
  }
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (clean === "/wam") return "/wam/acara";
  if (!clean.startsWith("/wam/")) return null;
  const sub = clean.slice("/wam/".length);
  const first = sub.split("/")[0];
  if (!MAIN_WAM_SEGMENT_SET.has(first)) return null;
  return `/wam/acara/${sub}`;
}

export type WamTakeoverAction =
  | { kind: "next" }
  | { kind: "rewrite"; destination: string }
  | { kind: "redirect"; destination: string };

const trimSlash = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname);

export function resolveWamTakeoverAction(pathname: string, search: string, takeover: boolean): WamTakeoverAction {
  if (!takeover) return { kind: "next" };
  const path = trimSlash(pathname);

  if (path === "/wam2026" || path.startsWith("/wam2026/")) {
    if (path === "/wam2026/opengraph-image" || path.startsWith("/wam2026/fotografer/")) return { kind: "next" };
    const rest = path.slice("/wam2026".length);
    return { kind: "redirect", destination: `/wam${rest}${search}` };
  }

  if (path === "/wam") {
    const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    if (params.has("versi")) {
      params.delete("versi");
      const query = params.toString();
      return { kind: "redirect", destination: query ? `/wam?${query}` : "/wam" };
    }
    return { kind: "rewrite", destination: `/wam/acara${search}` };
  }

  if (!path.startsWith("/wam/")) return { kind: "next" };
  if (FILE_EXT.test(path)) return { kind: "next" };

  const after = path.slice("/wam/".length);
  const slash = after.indexOf("/");
  const first = slash === -1 ? after : after.slice(0, slash);
  const rest = slash === -1 ? "" : after.slice(slash);

  if (PASSTHROUGH_WAM_SEGMENTS.has(first)) return { kind: "next" };
  if (first === "fotografer" && rest) return { kind: "rewrite", destination: `/fotografer${rest}${search}` };
  if (MAIN_WAM_SEGMENT_SET.has(first)) return { kind: "rewrite", destination: `/wam/acara/${first}${rest}${search}` };
  if (first === "notifications") return { kind: "redirect", destination: `/wam/notifikasi${search}` };
  // Akses MCP (a BOD's) lives on Pra WAM's Pengaturan only; WAM 2026 opens it as praWamPath.mcp.
  if (first === "settings" && !rest && new URLSearchParams(search).get("versi") === "pra") return { kind: "next" };
  if (first === "settings") return { kind: "redirect", destination: `/wam/saya/pengaturan${search}` };
  // Other apps link here: Hosting's "Profil akun" (the photo is in Saya) and Booking Ruangan's "Buka di WAM" (the same rooms and bookings).
  if (first === "account") return { kind: "redirect", destination: "/wam/saya" };
  if (first === "book") {
    const asked = new URLSearchParams(search);
    const booking = asked.get("booking");
    return { kind: "redirect", destination: booking ? bookingPath.booking(booking) : bookingPath.rooms({ date: asked.get("date") ?? undefined }) };
  }
  if (PRA_WAM_ONLY_SEGMENT_SET.has(first)) return { kind: "redirect", destination: "/wam" };

  // Remaining slugs belong to HR questionnaires (/wam/[slug]).
  return { kind: "next" };
}
