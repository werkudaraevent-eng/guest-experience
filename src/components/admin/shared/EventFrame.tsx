import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, ClipboardCheck, Crown, Eye, HandHeart, Images, Mail, MessageSquare, Pencil, ScanLine, Split, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { ConsoleLogoutButton, ConsoleShell, type ConsoleLink, type ConsoleNavGroup } from "@/components/console";
import admin from "@/components/admin/admin.module.css";
import type { EventPhase, EventRecord } from "@/lib/types";
import { currentPhase } from "@/lib/event-phase";
import { formatDateTime } from "@/lib/format";
import { ADMIN_HOME, ADMIN_LOGIN, ADMIN_LOGOUT_API, adminEventPath, eventPath, SUPER_ADMIN_HOME, type AdminTab } from "@/lib/routes";
import { currentAdmin } from "@/lib/server/admin-session";
import { listRsvps } from "@/lib/server/responses";
import { getBeo } from "@/lib/server/beo";
import { beoStatusLabels } from "@/lib/beo";
import { journeyLogo } from "./AdminHomeFrame";
import { EventMark, eventKinds, eventStage } from "./event-look";
import { PageTabs } from "./PageTabs";
import css from "./event-frame.module.css";

/*
 * An event's pages in the side menu (2 Dec 2026, option B "Menu ikut acara"; replaces the head with
 * tabs of 21 Nov 2026): "← Semua acara" on top, the event as a card, then only its own pages in
 * groups (Isi, Tamu, Operasional; a CSR page: Donasi). The panel opens with the page's name, where
 * the event stands, and the way to the guest page. On a phone the pages are also tabs under the head.
 */

export type EventPage = { tab: AdminTab; label: string; href: string; badge?: string; badgeLabel?: string };
export type EventBadges = { guests?: string; beo?: string };

const icons: Partial<Record<AdminTab, LucideIcon>> = {
  edit: Pencil, invitations: Mail, responses: ClipboardCheck, checkin: ScanLine, beo: UtensilsCrossed, gallery: Images, feedback: MessageSquare, donations: HandHeart, "donations-split": Split, preview: Eye,
};
const otherLabels: Partial<Record<AdminTab, string>> = { preview: "Pratinjau" };

/** An event's pages by its kind, in groups, and how its guest page is named. */
export function eventPages(event: EventRecord, badges: EventBadges = {}): { groups: { label: string; pages: EventPage[] }[]; publicLabel: string } {
  const page = (tab: AdminTab, label: string, badge?: string, badgeLabel?: string): EventPage => ({ tab, label, href: adminEventPath(event, tab), badge, badgeLabel });
  // A card, an E-Guide and a Panduan lokasi are read, not attended: their editor is all there is.
  if (event.event_kind === "kartu") return { publicLabel: "Buka kartu", groups: [{ label: "Isi", pages: [page("edit", "Edit kartu")] }] };
  if (event.event_kind === "eguide") return { publicLabel: "Buka E-Guide", groups: [{ label: "Isi", pages: [page("edit", "Edit E-Guide")] }] };
  if (event.event_kind === "panduan") return { publicLabel: "Buka panduan", groups: [{ label: "Isi", pages: [page("edit", "Edit panduan")] }] };
  // A CSR page takes donations, not guests.
  if (event.event_kind === "csr") return { publicLabel: "Buka halaman donasi", groups: [
    { label: "Isi", pages: [page("edit", "Edit halaman")] },
    { label: "Donasi", pages: [page("donations", "Donasi masuk"), page("donations-split", "Pembagian")] },
  ] };
  // An office visit (board 12): the confirmed guests and the BEO's status on their pages. No tickets, so no check-in.
  if (event.event_kind === "kunjungan") return { publicLabel: "Buka halaman tamu", groups: [
    { label: "Isi", pages: [page("edit", "Isi halaman")] },
    { label: "Tamu", pages: [page("responses", "Tamu & konfirmasi", badges.guests, "tamu hadir"), ...(event.invitation_mode === "personal" ? [page("invitations", "Tautan pribadi")] : [])] },
    { label: "Operasional", pages: [page("beo", "BEO", badges.beo, "status BEO"), page("gallery", "Foto"), page("feedback", "Survei")] },
  ] };
  return { publicLabel: "Buka undangan", groups: [
    { label: "Isi", pages: [page("edit", "Edit acara")] },
    { label: "Tamu", pages: [page("invitations", "Daftar tamu"), page("responses", "RSVP"), page("checkin", "Check-in")] },
    { label: "Operasional", pages: [page("beo", "BEO"), page("gallery", "Galeri foto"), page("feedback", "Feedback")] },
  ] };
}

type EventConsoleProps = {
  event: EventRecord; current: AdminTab; phase: EventPhase | undefined;
  person: { name: string; role: "admin" | "super" }; badges?: EventBadges; wide?: boolean; children: ReactNode;
  /** Dev previews only: where the menu's pages and "Semua acara" go instead of the real admin. */
  previewLinks?: { home: string; pages: Partial<Record<AdminTab, string>> };
};

/** The frame itself, from what it is given (the dev previews use it with sample events). */
export function EventConsole({ event, current, phase, person, badges, wide = false, children, previewLinks }: EventConsoleProps) {
  const listed = eventPages(event, badges);
  const publicLabel = listed.publicLabel;
  const groups = previewLinks ? listed.groups.map(group => ({ ...group, pages: group.pages.map(page => ({ ...page, href: previewLinks.pages[page.tab] ?? page.href })) })) : listed.groups;
  const pages = groups.flatMap(group => group.pages);
  const only = pages.length === 1;
  const kind = eventKinds[event.event_kind ?? "acara"];
  const where = eventStage(event, phase);
  const publicHref = event.status === "published" ? eventPath(event) : undefined;
  const pageLabel = pages.find(page => page.tab === current)?.label ?? otherLabels[current] ?? "Acara";
  const navGroups: ConsoleNavGroup[] = groups.map(group => ({ label: group.label, items: group.pages.map(page => {
    const Icon = icons[page.tab] ?? Pencil;
    return { key: page.tab, label: page.label, href: page.href, icon: <Icon size={20} />, badge: page.badge, badgeLabel: page.badgeLabel };
  }) }));
  const footerLinks: ConsoleLink[] = [
    ...(publicHref ? [{ key: "public", label: publicLabel, href: publicHref, icon: <ArrowUpRight size={20} />, external: true }] : []),
    ...(person.role === "super" ? [{ key: "super", label: "Super admin", href: SUPER_ADMIN_HOME, icon: <Crown size={20} /> }] : []),
  ];
  return <ConsoleShell theme="admin" area="Admin Journey" storageKey="admin-journey" className={admin.shell} logo={journeyLogo} wide={wide}
    person={{ name: person.name, sub: person.role === "super" ? "Super admin" : "Admin" }}
    back={{ label: event.event_kind === "panduan" ? "Menu utama" : "Semua acara", href: previewLinks?.home ?? ADMIN_HOME }}
    context={{ media: <EventMark event={event} size={40} />, title: event.title, sub: `${kind} · ${where.label}` }}
    groups={navGroups} current={current} pageTitle={only ? event.title : pageLabel}
    searchPlaceholder="Cari halaman acara" footerLinks={footerLinks} footer={<ConsoleLogoutButton endpoint={ADMIN_LOGOUT_API} redirectTo={ADMIN_LOGIN} />}>
    <header className={css.head}>
      <div className={css.text}>
        <p className={css.eyebrow}>{only ? kind : event.title}</p>
        <h1>{only ? event.title : pageLabel}</h1>
        <p className={css.meta}>
          <span className={css.pill} data-tone={where.tone}>{where.label}</span>
          <span>Disimpan {formatDateTime(event.updated_at)}</span>
        </p>
      </div>
      {publicHref
        ? <a href={publicHref} target="_blank" rel="noopener noreferrer" className={css.open}><ArrowUpRight size={16} aria-hidden="true" /> {publicLabel}<span className="sr-only"> (tab baru)</span></a>
        : <span className={css.unpublished}>Belum terbit</span>}
    </header>
    {!only && <PageTabs className={css.tabs} label="Halaman acara">
      <ul>{pages.map(page => {
        const Icon = icons[page.tab] ?? Pencil;
        return <li key={page.tab}><Link href={page.href} aria-current={page.tab === current ? "page" : undefined}>
          <Icon size={16} aria-hidden="true" /> {page.label}{page.badge && <span className={css.badge}>{page.badge}</span>}
        </Link></li>;
      })}</ul>
    </PageTabs>}
    {children}
  </ConsoleShell>;
}

/** Kunjungan Kantor's pages carry their numbers (board 12): confirmed guests and the BEO's status. Missing data leaves a page plain. */
async function visitBadges(eventId: string): Promise<EventBadges> {
  const [guests, beo] = await Promise.allSettled([listRsvps(eventId, { page: 1, attendance: "yes" }), getBeo(eventId)]);
  return {
    guests: guests.status === "fulfilled" && guests.value.total > 0 ? String(guests.value.total) : undefined,
    beo: beo.status === "fulfilled" && beo.value.migrated ? beoStatusLabels[beo.value.state.status] : undefined,
  };
}

/** Every page of an event, in the side menu. `wide` gives pages with a side preview (the editor) the panel's full width. */
export async function EventFrame({ event, current, wide = false, children }: { event: EventRecord; current: AdminTab; wide?: boolean; children: ReactNode }) {
  const [actor, badges] = await Promise.all([currentAdmin(), event.event_kind === "kunjungan" ? visitBadges(event.id) : Promise.resolve({})]);
  const role = actor?.role === "super" ? "super" : "admin";
  const name = actor?.role === "admin" && actor.kind === "person" ? actor.name : role === "super" ? "Super admin" : "Admin";
  return <EventConsole event={event} current={current} phase={currentPhase(event)} person={{ name, role }} badges={badges} wide={wide}>{children}</EventConsole>;
}
