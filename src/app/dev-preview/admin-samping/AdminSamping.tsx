"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import {
  ArrowLeft, ArrowUpRight, CalendarDays, ChevronRight, ChevronsLeft, ChevronsRight, Circle, CircleAlert, CircleCheck, CircleHelp,
  ClipboardCheck, Clock, Copy, Ellipsis, House, Images, KeyRound, LayoutDashboard, LayoutGrid, LayoutTemplate, LogOut, Mail, Menu,
  MessageSquare, PanelsTopLeft, Pencil, Plus, ScanLine, Search, UtensilsCrossed, X, type LucideIcon,
} from "lucide-react";
import css from "./admin-samping.module.css";
import { EditorPage } from "./EditorPage";
import { GuestPage, SAMPLE_GUESTS } from "./GuestPage";
import { Avatar, Pill } from "./parts";

/* ---------- Sample data (layout check only) ---------- */

type Status = "draft" | "live" | "day" | "done" | "archived" | "always";
type SampleEvent = { id: string; title: string; kind: string; tone: string; when: string; status: Status; photo?: string; guests: number };
const EVENTS: SampleEvent[] = [
  { id: "sinar", title: "Contoh Kunjungan PT Sinar Abadi", kind: "Welcome", tone: "#0d9488", when: "Senin, 7 Des 2026 · 09.00", status: "live", guests: 32 },
  { id: "lombok", title: "Contoh Trip Lombok bersama Mitra", kind: "Program", tone: "#0369a1", when: "Rabu, 2 Des 2026 · 08.00 WITA", status: "day", photo: "https://picsum.photos/seed/lombok-mitra/320/240", guests: 48 },
  { id: "tdn", title: "Contoh SM RO Jakarta TDN Yogyakarta", kind: "Handbook", tone: "#0284c7", when: "Kamis, 10 Des 2026 · 07.45", status: "live", photo: "https://picsum.photos/seed/sm-tdn/320/240", guests: 120 },
  { id: "kreatif", title: "Contoh Kunjungan Tim Kreatif", kind: "Welcome", tone: "#0d9488", when: "Selasa, 15 Des 2026 · 10.00", status: "draft", guests: 0 },
  { id: "lalu", title: "Contoh Kunjungan Bulan Lalu", kind: "Welcome", tone: "#0d9488", when: "Selasa, 17 Nov 2026 · 10.00", status: "done", guests: 18 },
  { id: "visit", title: "Your Visit to Werkudara", kind: "Panduan lokasi", tone: "#475569", when: "Selalu tayang", status: "always", guests: 0 },
  { id: "gala", title: "Contoh Gala Dinner 2025", kind: "Acara", tone: "#1f4fd1", when: "Jumat, 12 Des 2025 · 19.00", status: "archived", guests: 210 },
];
const RECENT = ["lombok", "sinar", "tdn"];
const STATUS: Record<Status, { label: string; tone: string }> = {
  draft: { label: "Draf", tone: "draft" }, live: { label: "Akan datang", tone: "ok" }, day: { label: "Hari H", tone: "day" },
  done: { label: "Selesai", tone: "done" }, archived: { label: "Arsip", tone: "muted" }, always: { label: "Tayang", tone: "ok" },
};

type Section = { key: string; label: string; icon: LucideIcon; badge?: string };
type SectionGroup = { label: string; items: Section[] };
const EVENT_GROUPS: SectionGroup[] = [
  { label: "Isi", items: [{ key: "ringkasan", label: "Ringkasan", icon: LayoutDashboard }, { key: "isi", label: "Isi halaman", icon: Pencil }] },
  { label: "Tamu", items: [{ key: "tamu", label: "Daftar tamu", icon: Mail, badge: "8" }, { key: "rsvp", label: "RSVP", icon: ClipboardCheck, badge: "4" }, { key: "checkin", label: "Check-in", icon: ScanLine }] },
  { label: "Operasional", items: [{ key: "beo", label: "BEO", icon: UtensilsCrossed, badge: "Menunggu" }, { key: "galeri", label: "Galeri", icon: Images }, { key: "survei", label: "Survei", icon: MessageSquare }] },
];
const EVENT_SECTIONS = EVENT_GROUPS.flatMap(group => group.items);

type SampleApp = { key: string; name: string; logo?: string; mark: string; tone: string; status: string; badge?: string; badgeLabel?: string; open?: string; sections: Section[] };
const APPS: SampleApp[] = [
  { key: "wam", name: "Pra WAM", logo: "/wam/icon-192.png", mark: "W", tone: "#1f4fd1", status: "WAM 34 hari lagi", badge: "2", badgeLabel: "permintaan reset password", open: "/wam",
    sections: [{ key: "ringkasan", label: "Ringkasan", icon: LayoutDashboard }, { key: "sesi", label: "Sesi dan agenda", icon: CalendarDays }, { key: "akun", label: "Akun karyawan", icon: KeyRound }, { key: "reset", label: "Permintaan reset", icon: CircleAlert, badge: "2" }, { key: "kuesioner", label: "Kuesioner", icon: ClipboardCheck }] },
  { key: "hr", name: "WG People", logo: "/people/icon-192.png", mark: "P", tone: "#2f6feb", status: "61 dari 86 sudah absen", open: "/hr",
    sections: [{ key: "ringkasan", label: "Ringkasan", icon: LayoutDashboard }, { key: "absen", label: "Absen harian", icon: Clock }, { key: "laporan", label: "Laporan", icon: ClipboardCheck }] },
  { key: "coffee", name: "WG Coffee", logo: "/coffee/icon-192.png", mark: "C", tone: "#2f6b5a", status: "3 klaim menunggu", badge: "3", badgeLabel: "klaim menunggu", open: "/coffee",
    sections: [{ key: "ringkasan", label: "Ringkasan", icon: LayoutDashboard }, { key: "klaim", label: "Klaim minuman", icon: ClipboardCheck, badge: "3" }, { key: "rapat", label: "Pesanan rapat", icon: CalendarDays }, { key: "menu", label: "Menu minuman", icon: LayoutGrid }] },
  { key: "booking", name: "Booking Ruangan", mark: "B", tone: "#0d9488", status: "5 booking hari ini", open: "/booking",
    sections: [{ key: "hari-ini", label: "Jadwal hari ini", icon: CalendarDays }, { key: "semua", label: "Semua booking", icon: ClipboardCheck }, { key: "ruang", label: "Ruangan", icon: LayoutGrid }] },
  { key: "tv", name: "TV kantor", mark: "TV", tone: "#ea580c", status: "3 TV tayang", open: "/tv",
    sections: [{ key: "tv", label: "Daftar TV", icon: LayoutGrid }, { key: "pengumuman", label: "Gambar pengumuman", icon: Images }] },
  { key: "wellbeing", name: "Wellbeing", mark: "WB", tone: "#e0457b", status: "Program Desember berjalan", open: "/wlm",
    sections: [{ key: "ringkasan", label: "Ringkasan", icon: LayoutDashboard }, { key: "program", label: "Program", icon: CalendarDays }] },
  { key: "karyawan", name: "Data karyawan", logo: "/data-karyawan/icon.svg", mark: "K", tone: "#4338ca", status: "86 karyawan aktif",
    sections: [{ key: "daftar", label: "Daftar karyawan", icon: LayoutGrid }, { key: "struktur", label: "Struktur", icon: PanelsTopLeft }, { key: "impor", label: "Impor Excel", icon: ArrowUpRight }] },
];
const SETTINGS: Section[] = [{ key: "akses", label: "Akses admin", icon: KeyRound }, { key: "halaman", label: "Halaman utama", icon: PanelsTopLeft }, { key: "templat", label: "Templat acara", icon: LayoutTemplate }];

/* ---------- Screens in the address hash, so Back works and nothing reloads ---------- */

type Screen =
  | { kind: "home" } | { kind: "events" } | { kind: "apps" }
  | { kind: "event"; id: string; section: string }
  | { kind: "app"; key: string; section: string }
  | { kind: "settings"; key: string };

function parse(hash: string): Screen {
  const [a, b, c] = hash.replace(/^#\/?/, "").split("/");
  if (a === "acara") {
    const event = EVENTS.find(item => item.id === b);
    if (!event) return { kind: "events" };
    return { kind: "event", id: event.id, section: EVENT_SECTIONS.some(item => item.key === c) ? c : "ringkasan" };
  }
  if (a === "aplikasi") {
    const app = APPS.find(item => item.key === b);
    if (!app) return { kind: "apps" };
    return { kind: "app", key: app.key, section: app.sections.some(item => item.key === c) ? c : app.sections[0].key };
  }
  if (a === "atur") return { kind: "settings", key: SETTINGS.some(item => item.key === b) ? b : "akses" };
  return { kind: "home" };
}
function href(screen: Screen): string {
  switch (screen.kind) {
    case "home": return "#beranda";
    case "events": return "#acara";
    case "apps": return "#aplikasi";
    case "event": return `#acara/${screen.id}/${screen.section}`;
    case "app": return `#aplikasi/${screen.key}/${screen.section}`;
    case "settings": return `#atur/${screen.key}`;
  }
}
function subscribe(onChange: () => void) { window.addEventListener("hashchange", onChange); return () => window.removeEventListener("hashchange", onChange); }
const useHash = () => useSyncExternalStore(subscribe, () => window.location.hash, () => "");

/* ---------- Small parts ---------- */

function AppIcon({ app, size = 22 }: { app: SampleApp; size?: number }) {
  return <span className={css.appIcon} style={{ "--tone": app.tone, "--size": `${size}px` } as CSSProperties} aria-hidden="true">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {app.logo ? <img src={app.logo} alt="" /> : <b data-long={app.mark.length > 1 || undefined}>{app.mark}</b>}
  </span>;
}
function Thumb({ event, size = 40 }: { event: SampleEvent; size?: number }) {
  const letters = event.title.replace(/^Contoh /, "").split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  return <span className={css.thumb} style={{ "--tone": event.tone, "--size": `${size}px` } as CSSProperties} aria-hidden="true">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <b>{letters}</b>{event.photo && <img src={event.photo} alt="" loading="lazy" />}
  </span>;
}

type NavItem = { key: string; label: string; href: string; icon?: LucideIcon; app?: SampleApp; event?: SampleEvent; badge?: string; badgeLabel?: string; count?: string; external?: boolean };

function NavLink({ item, current, rail, onPick }: { item: NavItem; current: boolean; rail: boolean; onPick?: () => void }) {
  const Icon = item.icon;
  return <a href={item.href} className={css.item} aria-current={current ? "page" : undefined} title={rail ? item.label : undefined} onClick={onPick}
    target={item.external ? "_blank" : undefined} rel={item.external ? "noopener noreferrer" : undefined}>
    {item.app ? <AppIcon app={item.app} /> : item.event ? <Thumb event={item.event} size={22} /> : Icon && <Icon size={19} aria-hidden="true" className={css.itemIcon} />}
    <span className={css.itemLabel}>{item.label}{item.external && <span className="sr-only"> (tab baru)</span>}</span>
    {item.badge && <span className={css.badge} data-word={/\D/.test(item.badge) || undefined}>{item.badge}{item.badgeLabel && <span className="sr-only"> {item.badgeLabel}</span>}</span>}
    {!item.badge && item.count && <span className={css.count}>{item.count}</span>}
    {item.external && !rail && <ArrowUpRight size={15} aria-hidden="true" className={css.externalIcon} />}
  </a>;
}

/* ---------- The side menu: global, or (option B) the open event's or app's own pages ---------- */

type SideProps = { screen: Screen; option: "a" | "b"; rail: boolean; drawer: boolean; onToggleRail?: () => void; onClose?: () => void; onSearch: () => void; onToast: (text: string) => void };

function Brand({ rail, drawer, onToggleRail, onClose }: SideProps) {
  return <div className={css.brand}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src="/werkudara-mark.png" alt="" className={css.brandMark} />
    <span className={css.brandText}><strong>Journey</strong><small>Admin Werkudara</small></span>
    {!drawer && onToggleRail && <button type="button" className={css.iconButton} onClick={onToggleRail} aria-label={rail ? "Lebarkan menu" : "Ciutkan menu"} title={rail ? "Lebarkan menu" : "Ciutkan menu"}>
      {rail ? <ChevronsRight size={18} aria-hidden="true" /> : <ChevronsLeft size={18} aria-hidden="true" />}
    </button>}
    {drawer && <button type="button" className={css.iconButton} onClick={onClose} aria-label="Tutup menu"><X size={22} aria-hidden="true" /></button>}
  </div>;
}

function Account({ rail, onToast }: SideProps) {
  return <div className={css.account}>
    <Avatar name="Contoh Dewi Lestari" size={34} />
    <span className={css.accountText}><strong>Contoh Dewi Lestari</strong><small>Super admin</small></span>
    <button type="button" className={css.iconButton} aria-label="Keluar" title={rail ? "Keluar" : "Keluar"} onClick={() => onToast("Prototipe: tombol Keluar belum bekerja")}><LogOut size={18} aria-hidden="true" /></button>
  </div>;
}

function GlobalMenu(props: SideProps) {
  const { screen, rail, drawer, onClose } = props;
  const pick = drawer ? onClose : undefined;
  const main: NavItem[] = [
    { key: "home", label: "Beranda", href: href({ kind: "home" }), icon: House },
    { key: "events", label: "Acara", href: href({ kind: "events" }), icon: CalendarDays, count: String(EVENTS.length) },
  ];
  const at = (key: string) => key === "home" ? screen.kind === "home" : key === "events" ? screen.kind === "events" || screen.kind === "event" : false;
  return <>
    <ul className={css.list}>{main.map(item => <li key={item.key}><NavLink item={item} current={at(item.key)} rail={rail} onPick={pick} /></li>)}</ul>
    <p className={css.groupLabel}>Terakhir dibuka</p>
    <ul className={css.list}>{RECENT.map(id => {
      const event = EVENTS.find(item => item.id === id)!;
      return <li key={id}><NavLink item={{ key: id, label: event.title.replace(/^Contoh /, ""), href: href({ kind: "event", id, section: "ringkasan" }), event }}
        current={false} rail={rail} onPick={pick} /></li>;
    })}</ul>
    <p className={css.groupLabel}>Aplikasi</p>
    <ul className={css.list}>{APPS.map(app => <li key={app.key}>
      <NavLink item={{ key: app.key, label: app.name, href: href({ kind: "app", key: app.key, section: app.sections[0].key }), app, badge: app.badge, badgeLabel: app.badgeLabel }}
        current={screen.kind === "app" && screen.key === app.key} rail={rail} onPick={pick} />
    </li>)}</ul>
    <p className={css.groupLabel}>Pengaturan</p>
    <ul className={css.list}>{SETTINGS.map(item => <li key={item.key}>
      <NavLink item={{ key: item.key, label: item.label, href: href({ kind: "settings", key: item.key }), icon: item.icon }}
        current={screen.kind === "settings" && screen.key === item.key} rail={rail} onPick={pick} />
    </li>)}</ul>
  </>;
}

function ContextMenu(props: SideProps & { back: NavItem; head: ReactNode; groups: SectionGroup[]; at: string; to: (section: string) => string; open?: NavItem }) {
  const { rail, drawer, onClose, back, head, groups, at, to, open } = props;
  const pick = drawer ? onClose : undefined;
  return <>
    <ul className={css.list}><li><NavLink item={back} current={false} rail={rail} onPick={pick} /></li></ul>
    <div className={css.context}>{head}</div>
    {groups.map(group => <div key={group.label}>
      {group.label && <p className={css.groupLabel}>{group.label}</p>}
      <ul className={css.list}>{group.items.map(item => <li key={item.key}>
        <NavLink item={{ key: item.key, label: item.label, href: to(item.key), icon: item.icon, badge: item.badge }} current={item.key === at} rail={rail} onPick={pick} />
      </li>)}</ul>
    </div>)}
    {open && <ul className={`${css.list} ${css.openLink}`}><li><NavLink item={open} current={false} rail={rail} /></li></ul>}
  </>;
}

function Side(props: SideProps) {
  const { screen, option, rail, onSearch } = props;
  let body: ReactNode = <GlobalMenu {...props} />;
  if (option === "b" && screen.kind === "event") {
    const event = EVENTS.find(item => item.id === screen.id)!;
    body = <ContextMenu {...props} back={{ key: "back", label: "Semua acara", href: href({ kind: "events" }), icon: ArrowLeft }}
      head={<><Thumb event={event} size={40} /><span className={css.contextText}><strong>{event.title}</strong><small>{event.kind} · {STATUS[event.status].label}</small></span></>}
      groups={EVENT_GROUPS} at={screen.section} to={section => href({ ...screen, section })}
      open={{ key: "open", label: "Buka halaman tamu", href: "#", icon: ArrowUpRight, external: false }} />;
  } else if (option === "b" && screen.kind === "app") {
    const app = APPS.find(item => item.key === screen.key)!;
    body = <ContextMenu {...props} back={{ key: "back", label: "Menu utama", href: href({ kind: "home" }), icon: ArrowLeft }}
      head={<><AppIcon app={app} size={40} /><span className={css.contextText}><strong>{app.name}</strong><small>{app.status}</small></span></>}
      groups={[{ label: "", items: app.sections }]} at={screen.section} to={section => href({ ...screen, section })}
      open={app.open ? { key: "open", label: "Buka aplikasi", href: app.open, icon: ArrowUpRight, external: true } : undefined} />;
  }
  return <div className={css.side} data-rail={rail || undefined}>
    <Brand {...props} />
    <button type="button" className={css.sideSearch} onClick={onSearch} title={rail ? "Cari" : undefined} aria-keyshortcuts="Control+K Meta+K">
      <Search size={18} aria-hidden="true" /><span>Cari</span><kbd>Ctrl K</kbd>
    </button>
    <nav className={css.nav} aria-label="Menu admin">{body}</nav>
    <div className={css.sideFoot}>
      <ul className={css.list}><li><NavLink item={{ key: "help", label: "Bantuan", href: "#", icon: CircleHelp }} current={false} rail={rail} onPick={() => props.onToast("Prototipe: halaman Bantuan menyusul")} /></li></ul>
      <Account {...props} />
    </div>
  </div>;
}

/* ---------- Page parts ---------- */

function PageHead({ back, media, title, sub, actions }: { back?: { label: string; href: string }; media?: ReactNode; title: string; sub?: ReactNode; actions?: ReactNode }) {
  return <header className={css.head}>
    {back && <a href={back.href} className={css.back}><ArrowLeft size={16} aria-hidden="true" /> {back.label}</a>}
    <div className={css.headRow}>
      {media}
      <div className={css.headText}><h1 className={css.title}>{title}</h1>{sub && <p className={css.sub}>{sub}</p>}</div>
      {actions && <div className={css.headActions}>{actions}</div>}
    </div>
  </header>;
}

/** `phoneOnly`: option B shows the pages in the side menu on wide screens, and as tabs on the phone. */
function Tabs({ items, at, to, phoneOnly = false }: { items: Section[]; at: string; to: (key: string) => string; phoneOnly?: boolean }) {
  return <nav className={`${css.tabs} ${phoneOnly ? css.phoneOnly : ""}`} aria-label="Bagian halaman">
    {items.map(item => { const Icon = item.icon; return <a key={item.key} href={to(item.key)} className={css.tab} aria-current={item.key === at ? "page" : undefined}>
      <Icon size={16} aria-hidden="true" />{item.label}{item.badge && <span className={css.tabBadge}>{item.badge}</span>}
    </a>; })}
  </nav>;
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div className={css.stat}><span>{label}</span><strong>{value}</strong>{note && <small>{note}</small>}</div>;
}

function Placeholder({ label }: { label: string }) {
  return <section className={css.card}>
    <div className={css.placeholder}>
      <span className={css.placeholderIcon}><LayoutGrid size={22} aria-hidden="true" /></span>
      <div><h2 className={css.cardTitle}>Isi {label} tetap seperti sekarang</h2>
        <p className={css.muted}>Prototipe ini hanya mengganti bingkai dan menu. Halaman {label} memakai isi yang sudah ada.</p></div>
    </div>
    <div className={css.ghost} aria-hidden="true">{[0, 1, 2, 3].map(n => <span key={n} />)}</div>
  </section>;
}

/* ---------- Screens ---------- */

function HomeScreen({ onToast }: { onToast: (text: string) => void }) {
  const todo = [
    { icon: KeyRound, text: "2 permintaan reset password", where: "Pra WAM", to: href({ kind: "app", key: "wam", section: "reset" }), tone: "warn" },
    { icon: ClipboardCheck, text: "3 klaim minuman menunggu persetujuan", where: "WG Coffee", to: href({ kind: "app", key: "coffee", section: "klaim" }), tone: "warn" },
    { icon: UtensilsCrossed, text: "BEO menunggu persetujuan klien", where: "Kunjungan PT Sinar Abadi", to: href({ kind: "event", id: "sinar", section: "beo" }), tone: "blue" },
    { icon: Pencil, text: "Masih draf, belum diterbitkan", where: "Kunjungan Tim Kreatif", to: href({ kind: "event", id: "kreatif", section: "isi" }), tone: "neutral" },
  ];
  const coming = EVENTS.filter(event => event.status === "day" || event.status === "live");
  return <>
    <PageHead title="Halo, Dewi" sub="Ringkasan acara dan aplikasi hari ini."
      actions={<button type="button" className={css.primary} onClick={() => onToast("Prototipe: Buat acara membuka formulir yang sudah ada")}><Plus size={18} aria-hidden="true" /> Buat acara</button>} />
    <div className={css.stats}>
      <Stat label="Acara berjalan" value="4" note="1 hari ini" />
      <Stat label="Tamu akan hadir" value="128" note="dari 200 undangan" />
      <Stat label="Karyawan aktif" value="86" note="semua punya akun" />
      <Stat label="Booking ruang hari ini" value="5" />
    </div>
    <div className={css.columns}>
      <section className={css.card}>
        <div className={css.cardHead}><h2 className={css.cardTitle}>Perlu ditindaklanjuti</h2><span className={css.cardCount}>{todo.length}</span></div>
        <ul className={css.rows}>{todo.map(item => { const Icon = item.icon; return <li key={item.text}>
          <a href={item.to} className={css.row}>
            <span className={css.rowIcon} data-tone={item.tone}><Icon size={18} aria-hidden="true" /></span>
            <span className={css.rowText}><strong>{item.text}</strong><small>{item.where}</small></span>
            <ChevronRight size={18} aria-hidden="true" className={css.chevron} />
          </a>
        </li>; })}</ul>
      </section>
      <section className={css.card}>
        <div className={css.cardHead}><h2 className={css.cardTitle}>Acara terdekat</h2><a href={href({ kind: "events" })} className={css.link}>Semua acara</a></div>
        <ul className={css.rows}>{coming.map(event => <li key={event.id}>
          <a href={href({ kind: "event", id: event.id, section: "ringkasan" })} className={css.row}>
            <Thumb event={event} size={40} />
            <span className={css.rowText}><strong>{event.title}</strong><small>{event.when}</small></span>
            <Pill tone={STATUS[event.status].tone}>{STATUS[event.status].label}</Pill>
          </a>
        </li>)}</ul>
      </section>
    </div>
    <section className={css.section}>
      <div className={css.cardHead}><h2 className={css.cardTitle}>Aplikasi</h2><a href={href({ kind: "apps" })} className={css.link}>Lihat semua</a></div>
      <AppGrid />
    </section>
  </>;
}

function AppGrid() {
  return <ul className={css.appGrid}>{APPS.map(app => <li key={app.key} className={css.appTile}>
    <a href={href({ kind: "app", key: app.key, section: app.sections[0].key })} className={css.appMain}>
      <AppIcon app={app} size={40} />
      <span className={css.rowText}><strong>{app.name}</strong><small data-waiting={app.badge ? true : undefined}>{app.status}</small></span>
    </a>
    {app.open && <a href={app.open} target="_blank" rel="noopener noreferrer" className={css.openButton} aria-label={`Buka ${app.name} (tab baru)`} title="Buka aplikasi"><ArrowUpRight size={16} aria-hidden="true" /></a>}
  </li>)}</ul>;
}

type Filter = "all" | "live" | "draft" | "archived";
function EventsScreen({ onToast }: { onToast: (text: string) => void }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const inFilter = (event: SampleEvent, which: Filter) => which === "all" ? event.status !== "archived"
    : which === "live" ? ["live", "day", "always"].includes(event.status) : which === "draft" ? event.status === "draft" : event.status === "archived";
  const chips: { key: Filter; label: string }[] = [{ key: "all", label: "Semua" }, { key: "live", label: "Tayang" }, { key: "draft", label: "Draf" }, { key: "archived", label: "Arsip" }];
  const shown = EVENTS.filter(event => inFilter(event, filter) && event.title.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <PageHead title="Acara" sub="Semua acara, kunjungan, program, dan panduan."
      actions={<button type="button" className={css.primary} onClick={() => onToast("Prototipe: Buat acara membuka formulir yang sudah ada")}><Plus size={18} aria-hidden="true" /> Buat acara</button>} />
    <div className={css.toolbar}>
      <div className={css.chips} role="group" aria-label="Saring acara">{chips.map(chip => <button key={chip.key} type="button" className={css.chip} aria-pressed={filter === chip.key} onClick={() => setFilter(chip.key)}>
        {chip.label} <span>{EVENTS.filter(event => inFilter(event, chip.key)).length}</span>
      </button>)}</div>
      <label className={css.searchField}><Search size={18} aria-hidden="true" /><span className="sr-only">Cari acara</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari acara" /></label>
    </div>
    <section className={`${css.card} ${css.flush}`}>
      {shown.length === 0 ? <p className={css.empty}>Tidak ada acara yang cocok. Coba kata lain atau pilih Semua.</p>
        : <ul className={css.table}>{shown.map(event => <li key={event.id} className={css.eventRow}>
          <a href={href({ kind: "event", id: event.id, section: "ringkasan" })} className={css.eventMain}>
            <Thumb event={event} size={44} />
            <span className={css.rowText}><strong>{event.title}</strong><small>{event.kind}<span className={css.whenInline}> · {event.when}</span></small></span>
          </a>
          <span className={css.when}>{event.when}</span>
          <span className={css.state}><Pill tone={STATUS[event.status].tone}>{STATUS[event.status].label}</Pill></span>
          <span className={css.rowActions}>
            <a href="#" className={css.ghostButton} onClick={e => { e.preventDefault(); onToast("Prototipe: membuka halaman tamu di tab baru"); }}><ArrowUpRight size={16} aria-hidden="true" /><span className={css.hideSmall}>Buka</span></a>
            <button type="button" className={css.iconButton} aria-label={`Lainnya untuk ${event.title}`} onClick={() => onToast("Prototipe: menu Duplikasi, Arsipkan, Hapus")}><Ellipsis size={18} aria-hidden="true" /></button>
          </span>
        </li>)}</ul>}
    </section>
  </>;
}

function EventScreen({ screen, option, onToast }: { screen: Extract<Screen, { kind: "event" }>; option: "a" | "b"; onToast: (text: string) => void }) {
  const event = EVENTS.find(item => item.id === screen.id)!;
  const section = EVENT_SECTIONS.find(item => item.key === screen.section)!;
  const status = STATUS[event.status];
  const head = <PageHead back={option === "a" ? { label: "Semua acara", href: href({ kind: "events" }) } : undefined}
    media={<Thumb event={event} size={52} />} title={option === "a" || screen.section === "ringkasan" ? event.title : section.label}
    sub={<>{option === "b" && screen.section !== "ringkasan" ? `${event.title} · ` : `${event.kind} · `}<Pill tone={status.tone}>{status.label}</Pill>{screen.section !== "isi" && <span className={css.saved}> · Tersimpan 10.42</span>}</>}
    actions={<a href="#" className={css.secondary} onClick={e => { e.preventDefault(); onToast("Prototipe: membuka halaman tamu di tab baru"); }}><ArrowUpRight size={18} aria-hidden="true" /> Buka halaman tamu</a>} />;
  let body: ReactNode = <Placeholder label={section.label} />;
  if (screen.section === "ringkasan") body = <>
    <div className={css.stats}>
      <Stat label="Diundang" value="8" />
      <Stat label="Akan hadir" value="4" note="50%" />
      <Stat label="Belum menjawab" value="3" note="kirim pengingat" />
      <Stat label="Sudah check-in" value="0" note="mulai hari H" />
    </div>
    <div className={css.columns}>
      <section className={css.card}>
        <div className={css.cardHead}><h2 className={css.cardTitle}>Langkah berikutnya</h2><span className={css.progressText}>2 dari 4 selesai</span></div>
        <div className={css.progress} role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={2} aria-label="Langkah selesai"><span style={{ width: "50%" }} /></div>
        <ul className={css.rows}>
          {[
            { done: true, text: "Isi halaman lengkap", note: "Tersimpan 10.42", to: "isi" },
            { done: true, text: "Undangan terkirim ke 8 tamu", note: "3 belum menjawab", to: "tamu" },
            { done: false, text: "BEO menunggu persetujuan klien", note: "Dikirim 30 Nov", to: "beo", action: "Ingatkan klien" },
            { done: false, text: "Siapkan check-in untuk hari H", note: "Pilih petugas dan cetak QR", to: "checkin", action: "Siapkan" },
          ].map(step => <li key={step.text} className={css.stepRow}><a href={href({ ...screen, section: step.to })} className={css.row}>
            <span className={css.step} data-done={step.done || undefined}>{step.done ? <CircleCheck size={20} aria-hidden="true" /> : <Circle size={20} aria-hidden="true" />}</span>
            <span className={css.rowText}><strong>{step.text}</strong><small>{step.note}</small></span>
            {!step.action && <ChevronRight size={18} aria-hidden="true" className={css.chevron} />}
          </a>{step.action && <a href={href({ ...screen, section: step.to })} className={css.ghostButton}>{step.action}</a>}</li>)}
        </ul>
      </section>
      <section className={css.card}>
        <div className={css.cardHead}><h2 className={css.cardTitle}>Halaman tamu</h2></div>
        <div className={css.share}>
          <code className={css.address}>journey.werkudara.com/e/contoh-sinar</code>
          <div className={css.shareActions}>
            <button type="button" className={css.secondary} onClick={() => onToast("Tautan disalin")}><Copy size={16} aria-hidden="true" /> Salin tautan</button>
            <a href="#" className={css.secondary} onClick={e => { e.preventDefault(); onToast("Prototipe: membuka halaman tamu di tab baru"); }}><ArrowUpRight size={16} aria-hidden="true" /> Buka</a>
          </div>
          <p className={css.muted}>Bagikan tautan ini lewat WhatsApp atau email. Tamu tidak perlu login.</p>
        </div>
      </section>
    </div>
  </>;
  if (screen.section === "tamu") body = <GuestPage onToast={onToast} />;
  if (screen.section === "isi") body = <EditorPage onToast={onToast} />;
  return <>
    {head}
    <Tabs items={EVENT_SECTIONS} at={screen.section} to={key => href({ ...screen, section: key })} phoneOnly={option === "b"} />
    {body}
  </>;
}

function AppScreen({ screen, option }: { screen: Extract<Screen, { kind: "app" }>; option: "a" | "b" }) {
  const app = APPS.find(item => item.key === screen.key)!;
  const section = app.sections.find(item => item.key === screen.section)!;
  return <>
    <PageHead back={option === "a" ? { label: "Beranda", href: href({ kind: "home" }) } : undefined} media={<AppIcon app={app} size={52} />}
      title={option === "a" ? app.name : section.label} sub={option === "a" ? app.status : `${app.name} · ${app.status}`}
      actions={app.open && <a href={app.open} target="_blank" rel="noopener noreferrer" className={css.secondary}><ArrowUpRight size={18} aria-hidden="true" /> Buka aplikasi<span className="sr-only"> (tab baru)</span></a>} />
    {app.sections.length > 1 && <Tabs items={app.sections} at={screen.section} to={key => href({ ...screen, section: key })} phoneOnly={option === "b"} />}
    <Placeholder label={section.label} />
  </>;
}

/* ---------- Search (Ctrl K) ---------- */

type Hit = { key: string; label: string; sub: string; href: string; icon?: LucideIcon; app?: SampleApp; event?: SampleEvent };
const HITS: Hit[] = [
  { key: "home", label: "Beranda", sub: "Menu", href: href({ kind: "home" }), icon: House },
  { key: "events", label: "Acara", sub: "Menu", href: href({ kind: "events" }), icon: CalendarDays },
  ...EVENTS.map(event => ({ key: `e-${event.id}`, label: event.title, sub: `Acara · ${event.kind}`, href: href({ kind: "event", id: event.id, section: "ringkasan" }), event })),
  ...APPS.map(app => ({ key: `a-${app.key}`, label: app.name, sub: "Aplikasi", href: href({ kind: "app", key: app.key, section: app.sections[0].key }), app })),
  ...SETTINGS.map(item => ({ key: `s-${item.key}`, label: item.label, sub: "Pengaturan", href: href({ kind: "settings", key: item.key }), icon: item.icon })),
  ...SAMPLE_GUESTS.map(guest => ({ key: `g-${guest.id}`, label: guest.name, sub: "Tamu · Kunjungan PT Sinar Abadi", href: href({ kind: "event", id: "sinar", section: "tamu" }), icon: Mail })),
];

function Palette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);
  const hits = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const all = words.length ? HITS.filter(hit => words.every(word => `${hit.label} ${hit.sub}`.toLowerCase().includes(word))) : HITS.slice(0, 2).concat(HITS.filter(hit => hit.event && RECENT.includes(hit.event.id)));
    return all.slice(0, 8);
  }, [query]);
  const go = (hit: Hit) => { window.location.hash = hit.href; onClose(); };
  return <dialog ref={dialog} className={css.palette} aria-label="Cari" onClose={() => { setQuery(""); setActive(0); onClose(); }}
    onClick={event => { if (event.target === dialog.current) onClose(); }}>
    {open && <div className={css.paletteInner}>
      <label className={css.paletteField}><Search size={20} aria-hidden="true" /><span className="sr-only">Cari</span>
        <input autoFocus value={query} placeholder="Cari acara, tamu, aplikasi, atau halaman" onChange={event => { setQuery(event.target.value); setActive(0); }}
          onKeyDown={event => {
            if (event.key === "ArrowDown") { event.preventDefault(); setActive(n => Math.min(n + 1, hits.length - 1)); }
            if (event.key === "ArrowUp") { event.preventDefault(); setActive(n => Math.max(n - 1, 0)); }
            if (event.key === "Enter" && hits[active]) { event.preventDefault(); go(hits[active]); }
          }} />
        <kbd>Esc</kbd>
      </label>
      {hits.length === 0 ? <p className={css.empty}>Tidak ditemukan. Coba nama acara, tamu, atau aplikasi.</p>
        : <ul className={css.hits}>{!query && <li className={css.hitsLabel}>Saran</li>}{hits.map((hit, index) => { const Icon = hit.icon; return <li key={hit.key}>
          <a href={hit.href} className={css.hit} data-active={index === active || undefined} onMouseEnter={() => setActive(index)} onClick={event => { event.preventDefault(); go(hit); }}>
            {hit.app ? <AppIcon app={hit.app} size={28} /> : hit.event ? <Thumb event={hit.event} size={28} /> : Icon && <span className={css.hitIcon}><Icon size={16} aria-hidden="true" /></span>}
            <span className={css.rowText}><strong>{hit.label}</strong><small>{hit.sub}</small></span>
            <ChevronRight size={16} aria-hidden="true" className={css.chevron} />
          </a>
        </li>; })}</ul>}
    </div>}
  </dialog>;
}

/* ---------- The frame ---------- */

function titleOf(screen: Screen): string {
  switch (screen.kind) {
    case "home": return "Beranda";
    case "events": return "Acara";
    case "apps": return "Aplikasi";
    case "event": return EVENT_SECTIONS.find(item => item.key === screen.section)!.label === "Ringkasan" ? EVENTS.find(item => item.id === screen.id)!.title.replace(/^Contoh /, "") : EVENT_SECTIONS.find(item => item.key === screen.section)!.label;
    case "app": return APPS.find(item => item.key === screen.key)!.name;
    case "settings": return SETTINGS.find(item => item.key === screen.key)!.label;
  }
}
function crumbsOf(screen: Screen): { label: string; href?: string }[] {
  const home = { label: "Beranda", href: href({ kind: "home" }) };
  switch (screen.kind) {
    case "home": return [{ label: "Beranda" }];
    case "events": return [home, { label: "Acara" }];
    case "apps": return [home, { label: "Aplikasi" }];
    case "event": {
      const event = EVENTS.find(item => item.id === screen.id)!;
      const section = EVENT_SECTIONS.find(item => item.key === screen.section)!;
      return [home, { label: "Acara", href: href({ kind: "events" }) }, { label: event.title.replace(/^Contoh /, ""), href: href({ ...screen, section: "ringkasan" }) }, ...(screen.section === "ringkasan" ? [] : [{ label: section.label }])];
    }
    case "app": {
      const app = APPS.find(item => item.key === screen.key)!;
      return [home, { label: app.name, href: href({ ...screen, section: app.sections[0].key }) }, { label: app.sections.find(item => item.key === screen.section)!.label }];
    }
    case "settings": return [home, { label: "Pengaturan" }, { label: SETTINGS.find(item => item.key === screen.key)!.label }];
  }
}

export function AdminSamping({ initial }: { initial: "a" | "b" }) {
  const screen = parse(useHash());
  const [option, setOption] = useState(initial);
  const [rail, setRail] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [toast, setToast] = useState<{ text: string; id: number } | null>(null);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const screenKey = href(screen);

  useEffect(() => { window.scrollTo({ top: 0 }); }, [screenKey]);
  useEffect(() => {
    const node = drawerRef.current;
    if (!node) return;
    if (drawer && !node.open) node.showModal();
    if (!drawer && node.open) node.close();
  }, [drawer]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setDrawer(false); setPalette(true); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (text: string) => setToast(previous => ({ text, id: (previous?.id ?? 0) + 1 }));
  const openSearch = () => { setDrawer(false); setPalette(true); };
  const pickOption = (value: "a" | "b") => { setOption(value); window.history.replaceState(null, "", `?opsi=${value}${window.location.hash}`); };
  const sideProps: SideProps = { screen, option, rail, drawer: false, onToggleRail: () => setRail(!rail), onSearch: openSearch, onToast: showToast };
  const crumbs = crumbsOf(screen);

  let content: ReactNode;
  if (screen.kind === "home") content = <HomeScreen onToast={showToast} />;
  else if (screen.kind === "events") content = <EventsScreen onToast={showToast} />;
  else if (screen.kind === "apps") content = <><PageHead title="Aplikasi" sub="Semua aplikasi yang Anda kelola." /><AppGrid /></>;
  else if (screen.kind === "event") content = <EventScreen screen={screen} option={option} onToast={showToast} />;
  else if (screen.kind === "app") content = <AppScreen screen={screen} option={option} />;
  else { const item = SETTINGS.find(entry => entry.key === screen.key)!; content = <><PageHead title={item.label} sub="Khusus super admin." /><Placeholder label={item.label} /></>; }

  const tabTo = (kind: "home" | "events" | "apps") => screen.kind === kind || (kind === "events" && screen.kind === "event") || (kind === "apps" && screen.kind === "app");

  return <div className={css.root} data-rail={rail || undefined}>
    <a href="#isi" className={css.skip}>Langsung ke isi</a>
    <aside className={css.sidebar}><Side {...sideProps} /></aside>

    <header className={css.phoneBar}>
      <button type="button" className={css.iconButton} aria-label="Buka menu" aria-haspopup="dialog" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={22} aria-hidden="true" /></button>
      <strong className={css.phoneTitle}>{titleOf(screen)}</strong>
      <button type="button" className={css.iconButton} aria-label="Cari" onClick={openSearch}><Search size={21} aria-hidden="true" /></button>
    </header>

    <dialog ref={drawerRef} className={css.drawer} aria-label="Menu admin" onClose={() => setDrawer(false)} onClick={event => { if (event.target === drawerRef.current) setDrawer(false); }}>
      {drawer && <Side {...sideProps} drawer rail={false} onClose={() => setDrawer(false)} />}
    </dialog>

    <main id="isi" className={css.main} tabIndex={-1}>
      <div className={css.topbar}>
        <nav aria-label="Lokasi" className={css.crumbs}><ol>{crumbs.map((crumb, index) => <li key={`${crumb.label}-${index}`}>
          {crumb.href && index < crumbs.length - 1 ? <a href={crumb.href}>{crumb.label}</a> : <span aria-current="page">{crumb.label}</span>}
        </li>)}</ol></nav>
        <button type="button" className={css.topSearch} onClick={openSearch} aria-keyshortcuts="Control+K Meta+K">
          <Search size={17} aria-hidden="true" /><span>Cari acara, tamu, aplikasi</span><kbd>Ctrl K</kbd>
        </button>
      </div>
      <div key={screenKey} className={css.content}>{content}</div>
    </main>

    <nav className={css.tabBar} aria-label="Menu cepat">
      <a href={href({ kind: "home" })} aria-current={tabTo("home") ? "page" : undefined}><House size={22} aria-hidden="true" /><span>Beranda</span></a>
      <a href={href({ kind: "events" })} aria-current={tabTo("events") ? "page" : undefined}><CalendarDays size={22} aria-hidden="true" /><span>Acara</span></a>
      <a href={href({ kind: "apps" })} aria-current={tabTo("apps") ? "page" : undefined}><LayoutGrid size={22} aria-hidden="true" /><span>Aplikasi</span><i aria-hidden="true" /></a>
      <button type="button" onClick={() => setDrawer(true)}><Menu size={22} aria-hidden="true" /><span>Menu</span></button>
    </nav>

    <div className={css.proto} role="group" aria-label="Pilihan prototipe">
      <span>Prototipe</span>
      <button type="button" aria-pressed={option === "a"} onClick={() => pickOption("a")}>A · Menu tetap</button>
      <button type="button" aria-pressed={option === "b"} onClick={() => pickOption("b")}>B · Menu ikut acara</button>
    </div>

    <Palette open={palette} onClose={() => setPalette(false)} />
    {toast && <div key={toast.id} className={css.toast} role="status">{toast.text}</div>}
  </div>;
}
