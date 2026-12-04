import type { ReactNode } from "react";
import { Crown, Home } from "lucide-react";
import { ConsoleLogoutButton, ConsoleShell, type ConsoleLink, type ConsoleNavGroup, type ConsoleSearchItem } from "@/components/console";
import admin from "@/components/admin/admin.module.css";
import type { EventRecord } from "@/lib/types";
import type { StandaloneApp } from "@/lib/server/standalone-apps";
import { ADMIN_HOME, ADMIN_LOGIN, ADMIN_LOGOUT_API, adminEventPath, SUPER_ADMIN_HOME } from "@/lib/routes";
import { AppMark, EventMark, eventKinds, waitingBadge } from "./event-look";

/** Journey's mark in the menu's identity card. */
export const journeyLogo = <>
  {/* eslint-disable-next-line @next/next/no-img-element */}
  <img src="/werkudara_icon.png" alt="" width={32} height={32} style={{ width: "100%", height: "100%", objectFit: "contain", background: "#fff" }} />
</>;

/**
 * Beranda (2 Dec 2026, option B "Menu ikut acara"): the page lists every event and app itself, so
 * it has no side menu (3 Dec 2026, the owner saw the same list twice); a top bar carries Super admin
 * and Keluar. The groups still feed the search (Ctrl/⌘+K). Opening an event or an app brings the
 * menu with that one's own pages and the way back on top.
 */
export function AdminHomeFrame({ name, role, events, apps, children, preview }: {
  name: string; role: "admin" | "super"; events: EventRecord[]; apps: StandaloneApp[]; children: ReactNode;
  /** Dev previews only: where Beranda, every event and Super admin open instead of the real admin. */
  preview?: { home: string; event: string; super: string };
}) {
  const eventHref = (event: EventRecord) => preview?.event ?? adminEventPath(event);
  const guides = events.filter(event => event.event_kind === "panduan");
  const recent = events.filter(event => event.event_kind !== "panduan" && event.status !== "archived")
    .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)).slice(0, 3);
  const groups: ConsoleNavGroup[] = [
    { label: "Journey", items: [{ key: "home", label: "Beranda", href: preview?.home ?? ADMIN_HOME, icon: <Home size={20} /> }] },
    ...(recent.length ? [{ label: "Terakhir diubah", items: recent.map(event => ({ key: `event-${event.id}`, label: event.title, href: eventHref(event), icon: <EventMark event={event} size={20} /> })) }] : []),
    ...(apps.length + guides.length ? [{ label: "Aplikasi", items: [
      ...apps.map(app => ({ key: `app-${app.key}`, label: app.name, href: app.manage.href, icon: <AppMark app={app.key} />, ...waitingBadge(app.waiting?.label) })),
      ...guides.map(guide => ({ key: `event-${guide.id}`, label: guide.title, href: eventHref(guide), icon: <EventMark event={guide} size={20} /> })),
    ] }] : []),
  ];
  const searchItems: ConsoleSearchItem[] = events.map(event => ({ key: event.id, label: event.title, href: eventHref(event), sub: eventKinds[event.event_kind ?? "acara"], icon: <EventMark event={event} size={20} /> }));
  const footerLinks: ConsoleLink[] = role === "super" ? [{ key: "super", label: "Super admin", href: preview?.super ?? SUPER_ADMIN_HOME, icon: <Crown size={20} /> }] : [];
  return <ConsoleShell theme="admin" area="Admin Journey" storageKey="admin-journey" className={admin.shell} logo={journeyLogo}
    person={{ name, sub: role === "super" ? "Super admin" : "Admin" }} groups={groups} current="home" pageTitle="Beranda" menu={false}
    searchItems={searchItems} searchPlaceholder="Cari acara atau halaman"
    footerLinks={footerLinks} footer={<ConsoleLogoutButton endpoint={ADMIN_LOGOUT_API} redirectTo={ADMIN_LOGIN} />}>
    {children}
  </ConsoleShell>;
}
