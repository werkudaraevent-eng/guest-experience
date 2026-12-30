import type { CSSProperties } from "react";
import type { EventKind, EventPhase, EventRecord } from "@/lib/types";
import type { StandaloneApp } from "@/lib/server/standalone-apps";
import { bookingPath, coffeePath } from "@/lib/routes";
import css from "./event-look.module.css";

/*
 * How an event and an app look wherever the admin names them (2 Dec 2026, with the side menu):
 * Beranda's list, the side menu's "Terakhir diubah" and "Aplikasi", and an event's own menu card.
 */

export const eventKinds: Record<EventKind, string> = { kunjungan: "Welcome", acara: "Acara", program: "Program", handbook: "Handbook", kartu: "Kartu", eguide: "E-Guide", csr: "Friday Sharing", panduan: "Panduan lokasi" };
/** A colour per kind, behind an event that has no photo yet. */
export const kindTones: Record<EventKind, string> = { kunjungan: "#0d9488", acara: "#1f4fd1", program: "#0369a1", handbook: "#0284c7", kartu: "#b45309", eguide: "#15803d", csr: "#e0457b", panduan: "#475569" };

export type StageTone = "ok" | "day" | "done" | "draft" | "muted";
/** Where an event stands, in one word, and the tone of its pill. */
export function eventStage(event: EventRecord, phase: EventPhase | undefined): { label: string; tone: StageTone } {
  if (event.status === "draft") return { label: "Draf", tone: "draft" };
  if (event.status === "archived") return { label: "Arsip", tone: "muted" };
  if (event.event_kind === "panduan") return { label: "Tayang", tone: "ok" };
  if (phase === "day") return { label: "Hari H", tone: "day" };
  if (phase === "after") return { label: "Selesai", tone: "done" };
  return { label: "Akan datang", tone: "ok" };
}

export const eventInitials = (title: string) => title.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join("").toUpperCase();

/** The smallest of the main photo's sizes that is at least `min` pixels wide. */
export function eventPhoto(event: EventRecord, min = 160): string | undefined {
  if (!event.hero?.srcset?.length) return event.hero?.url;
  return [...event.hero.srcset].sort((a, b) => a.width - b.width).find(source => source.width >= min)?.url ?? event.hero.url;
}

/** An event's main photo as a small square; its kind's colour and initials when it has none. */
export function EventMark({ event, size = 40 }: { event: EventRecord; size?: number }) {
  const photo = eventPhoto(event, size * 2 >= 160 ? 240 : 160);
  return <span className={css.mark} style={{ "--size": `${size}px`, "--tone": kindTones[event.event_kind ?? "acara"] } as CSSProperties} aria-hidden="true">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {photo ? <img src={photo} alt="" loading="lazy" decoding="async" /> : <b>{eventInitials(event.title)}</b>}
  </span>;
}

/** Each app's own logo (its launcher icon) when it has one; else its mark on its colour. */
export const appLooks: Record<StandaloneApp["key"], { logo?: string; mark: string; tone: string }> = {
  wam: { logo: "/wam/icon-192.png", mark: "W", tone: "#1f4fd1" },
  wam_acara: { logo: "/wam/pegasus-jaringan-terang.svg", mark: "26", tone: "#0b1f4d" },
  hr: { logo: "/people/icon-192.png", mark: "P", tone: "#2f6feb" },
  coffee: { logo: coffeePath.icon("icon-192.png"), mark: "C", tone: "#2f6b5a" },
  booking: { logo: bookingPath.icon("icon-192.png"), mark: "B", tone: "#0d9488" },
  tv: { mark: "TV", tone: "#ea580c" },
  wellbeing: { logo: "/wlm/icon-192.png", mark: "WLM", tone: "#e0457b" },
  karyawan: { logo: "/data-karyawan/icon.svg", mark: "K", tone: "#4338ca" },
  hosting: { logo: "/hosting/icon-192.png", mark: "H", tone: "#1551a0" },
  up: { mark: "U", tone: "#7a1622" },
};

/** An app's logo as a small square, for the side menu. */
export function AppMark({ app, size = 20 }: { app: StandaloneApp["key"]; size?: number }) {
  const look = appLooks[app];
  return <span className={css.mark} data-app style={{ "--size": `${size}px`, "--tone": look.tone } as CSSProperties} aria-hidden="true">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {look.logo ? <img src={look.logo} alt="" /> : <b data-long={look.mark.length > 2 || undefined}>{look.mark}</b>}
  </span>;
}

/** The leading count of an app's "waiting" line ("3 permintaan reset password" gives 3 and the rest). */
export function waitingBadge(label: string | undefined): { badge: string; badgeLabel: string } | undefined {
  const match = label?.match(/^(\d+)\s+(.+)$/);
  return match ? { badge: match[1], badgeLabel: match[2] } : undefined;
}
