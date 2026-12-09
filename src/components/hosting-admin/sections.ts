import { CalendarDays, LayoutDashboard, Settings2, UsersRound, type LucideIcon } from "lucide-react";

/*
 * Admin Hosting's sections (8 Dec 2026): the admin of the Hosting app (office visits) in Journey
 * Admin. It shows to whoever is HR or General Affair by their job in Journey (lib/hosting/access.ts),
 * nobody is added by hand. The menu, Ringkasan and the page titles read this list.
 * While Hosting is a prototype the pages live at /dev-preview/hosting-admin?bagian=...
 */
export type HostingAdminSectionKey = "ringkasan" | "kunjungan" | "tamu" | "pengaturan";
export type HostingAdminSection = { key: HostingAdminSectionKey; label: string; group: string; href: string; icon: LucideIcon; summary: string };

export const HOSTING_ADMIN_LABEL = "Admin Hosting";
export const HOSTING_ADMIN_BASE = "/dev-preview/hosting-admin";
export const hostingAdminHref = (key: HostingAdminSectionKey, extra = "", base = HOSTING_ADMIN_BASE) => `${base}${key === "ringkasan" && !extra ? "" : `?bagian=${key}${extra}`}`;

export const hostingAdminSections: readonly HostingAdminSection[] = [
  { key: "ringkasan", label: "Ringkasan", group: "Ikhtisar", href: hostingAdminHref("ringkasan"), icon: LayoutDashboard, summary: "Kunjungan pekan ini dan yang perlu diurus." },
  { key: "kunjungan", label: "Kunjungan", group: "Kunjungan", href: hostingAdminHref("kunjungan"), icon: CalendarDays, summary: "Semua kunjungan dengan detail, tamu, riwayat, pesan GA, dan BEO." },
  { key: "tamu", label: "Tamu & perusahaan", group: "Kunjungan", href: hostingAdminHref("tamu"), icon: UsersRound, summary: "Orang dan perusahaan yang pernah datang, dan semua kunjungannya." },
  { key: "pengaturan", label: "Pengaturan", group: "Pengaturan", href: hostingAdminHref("pengaturan"), icon: Settings2, summary: "Daftar pilihan, grup WhatsApp GA, dan siapa yang mengelola." },
];

export const hostingAdminSection = (key: HostingAdminSectionKey): HostingAdminSection => hostingAdminSections.find(section => section.key === key)!;

export function hostingAdminGroups(): { label: string; sections: HostingAdminSection[] }[] {
  const groups: { label: string; sections: HostingAdminSection[] }[] = [];
  for (const section of hostingAdminSections) {
    const group = groups.find(item => item.label === section.group);
    if (group) group.sections.push(section);
    else groups.push({ label: section.group, sections: [section] });
  }
  return groups;
}

export const isHostingAdminSection = (value: string | undefined): value is HostingAdminSectionKey => hostingAdminSections.some(section => section.key === value);
