"use client";

import type { MouseEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";

const DIRECT_SLUGS = new Set([
  "pengaturan",
  "panitia",
  "rundown",
  "kamar",
  "perjalanan",
  "panduan",
  "info-acara",
  "kelompok",
  "peserta",
  "game",
  "ai",
  "operasi",
]);

/**
 * Map real Admin WAM 2026 URLs to their local dev-preview equivalents so clicking
 * sidebar items, breadcrumbs, tabs, and Ringkasan cards stays inside dev-preview.
 */
export function mapAdminPreviewHref(pathname: string, search = ""): string | null {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (clean === "/admin" || clean === "/admin/wam2026" || clean === "/admin/wam-acara") {
    return "/dev-preview/wam2026/admin/ringkasan";
  }
  const prefix = "/admin/wam2026/";
  if (!clean.startsWith(prefix)) return null;
  const rest = clean.slice(prefix.length);
  const [slug] = rest.split("/");
  if (DIRECT_SLUGS.has(slug)) {
    return `/dev-preview/wam2026/admin/${slug}${search}`;
  }
  if (slug === "kuis") return "/dev-preview/wam2026/kuis/admin";
  if (slug === "misi") return "/dev-preview/wam2026/admin-misi";
  if (slug === "fotografer") return "/dev-preview/wam2026/admin-fotografer";
  if (slug === "peta") return "/dev-preview/wam2026/peta?layar=panitia";
  return null;
}

/**
 * Intercepts normal left-clicks on Admin WAM links inside dev-preview and routes
 * them to preview pages instead of redirecting to /admin/login.
 */
export function AdminPreviewLinkRouter({ children }: { children: ReactNode }) {
  const router = useRouter();

  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
    if (!anchor || (anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
    let url: URL;
    try {
      url = new URL(anchor.href, window.location.href);
    } catch {
      return;
    }
    if (url.origin !== window.location.origin) return;
    const mapped = mapAdminPreviewHref(url.pathname, url.search);
    if (!mapped) return;
    event.preventDefault();
    router.push(`${mapped}${url.hash}`);
  }

  return <div onClickCapture={onClickCapture}>{children}</div>;
}
