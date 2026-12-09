"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronsLeft, ChevronsRight, Menu, Search, X } from "lucide-react";
import css from "./console.module.css";
import { CommandPalette, type PaletteItem } from "./CommandPalette";
import { consoleThemeClass } from "./ConsoleTheme";
import { Avatar } from "./Pill";
import { useStoredValue } from "./storage";
import type { ConsoleContext, ConsoleLink, ConsoleNavGroup, ConsolePerson, ConsoleSearchItem, ConsoleThemeName } from "./types";

export type ConsoleShellProps = {
  theme?: ConsoleThemeName;
  /** "Admin WAM" or "Kelola acara": the identity card, the phone bar and the menu's name. */
  area: string;
  person?: ConsolePerson;
  /** Replaces the blue "W" square (32 px). */
  logo?: ReactNode;
  groups: readonly ConsoleNavGroup[];
  /**
   * The way back above the menu (2 Dec 2026, admin option B): "Menu utama" in an app's admin,
   * "Semua acara" in an event's. The menu then holds only the pages of what is open.
   */
  back?: ConsoleLink;
  /**
   * A slim head (8 Dec 2026, an event's pages): the sidebar opens with the context card alone. Its media
   * is the way back (to `back`) and the fold or close button sits inside it. No identity card, no search
   * button (Ctrl/⌘+K still opens it) and no separate way-back row.
   */
  lean?: boolean;
  /** What the menu belongs to, as a card under the way back (an event's photo, name and stage). */
  context?: ConsoleContext;
  /** The key of the menu item to mark as this page. */
  current?: string;
  /** The phone bar's title; the current item's label by default. */
  pageTitle?: string;
  footerLinks?: readonly ConsoleLink[];
  /** After the footer links, e.g. ConsoleLogoutButton. */
  footer?: ReactNode;
  /** More places for the search besides the menu (people, pages not in the menu). */
  searchItems?: readonly ConsoleSearchItem[];
  searchPlaceholder?: string;
  /** Where the collapsed sidebar is remembered; one per area. */
  storageKey?: string;
  /** The page uses the panel's full width instead of 80rem. */
  wide?: boolean;
  /**
   * Without the side menu (3 Dec 2026, Beranda): the page already lists the events and apps, so a
   * menu beside it only said the same twice. A top bar carries the name, the footer links and the
   * footer (Keluar) instead; Ctrl/⌘+K still finds every page.
   */
  menu?: boolean;
  className?: string;
  children: ReactNode;
};

type SideProps = ConsoleShellProps & {
  variant: "column" | "drawer";
  rail: boolean;
  folded: ReadonlySet<string>;
  onFold: (group: string) => void;
  onSearch: () => void;
  onCollapse?: () => void;
  onClose?: () => void;
};

/** The fold button in the column and the close button in the drawer. */
function SideButtons({ rail, variant, onCollapse, onClose }: Pick<SideProps, "rail" | "variant" | "onCollapse" | "onClose">) {
  return <>
    {variant === "column" && onCollapse && <button type="button" className={css.iconButton} onClick={onCollapse}
      aria-label={rail ? "Lebarkan menu" : "Ciutkan menu"} title={rail ? "Lebarkan menu" : "Ciutkan menu"}>
      {rail ? <ChevronsRight size={18} aria-hidden="true" /> : <ChevronsLeft size={18} aria-hidden="true" />}
    </button>}
    {variant === "drawer" && <button type="button" className={`${css.iconButton} ${css.closeButton}`} aria-label="Tutup menu" onClick={onClose}><X size={22} aria-hidden="true" /></button>}
  </>;
}

function Identity({ area, person, logo, rail, variant, onCollapse, onClose }: SideProps) {
  return <div className={css.identity}>
    <span className={css.logo} aria-hidden="true">{logo ?? "W"}</span>
    <span className={css.identityText}><strong>{area}</strong>{person && <small>{[person.name, person.sub].filter(Boolean).join(" · ")}</small>}</span>
    <SideButtons rail={rail} variant={variant} onCollapse={onCollapse} onClose={onClose} />
  </div>;
}

/** The sidebar's content: identity, search, the groups, then the footer. The same in the column, the rail and the drawer. */
function Side(props: SideProps) {
  const { groups, current, footerLinks = [], footer, rail, folded, onFold, onSearch, searchPlaceholder = "Cari halaman atau orang", variant } = props;
  const id = useId();
  return <div className={`${css.side} ${rail ? css.rail : ""}`}>
    {!props.lean && <Identity {...props} />}
    {!props.lean && <button type="button" className={css.search} onClick={onSearch} aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" title={rail ? searchPlaceholder : undefined}>
      <Search size={18} aria-hidden="true" /><span className={css.searchText}>{searchPlaceholder}</span><kbd className={css.kbd} aria-hidden="true">Ctrl K</kbd>
    </button>}
    {props.back && !props.lean && <Link href={props.back.href} className={`${css.item} ${css.back}`} title={rail ? props.back.label : undefined}
      onClick={variant === "drawer" ? props.onClose : undefined}>
      <span className={css.itemIcon} aria-hidden="true">{props.back.icon ?? <ArrowLeft size={18} />}</span><span className={css.itemLabel}>{props.back.label}</span>
    </Link>}
    {props.context && <div className={css.context} data-lean={props.lean ? "" : undefined}>
      {props.context.media && (props.lean && props.back
        ? <Link href={props.back.href} className={css.contextMedia} aria-label={props.back.label} title={props.back.label} onClick={variant === "drawer" ? props.onClose : undefined}>{props.context.media}</Link>
        : <span className={css.contextMedia} aria-hidden="true">{props.context.media}</span>)}
      <span className={css.contextText}><strong>{props.context.title}</strong>{props.context.sub && <small>{props.context.sub}</small>}</span>
      {props.lean && <SideButtons rail={rail} variant={variant} onCollapse={props.onCollapse} onClose={props.onClose} />}
    </div>}
    <nav className={css.groups} aria-label={`Menu ${props.area}`}>
      {groups.map((group, index) => {
        const listId = `${id}-${variant}-${index}`;
        const open = rail || !folded.has(group.label);
        return <div key={group.label} className={css.group}>
          <button type="button" className={css.groupHead} aria-expanded={open} aria-controls={listId} onClick={() => onFold(group.label)}>
            <span>{group.label}</span><ChevronDown size={16} aria-hidden="true" />
          </button>
          <ul id={listId} className={css.groupList} hidden={!open} aria-label={rail ? group.label : undefined}>
            {group.items.map(item => <li key={item.key}>
              <Link href={item.href} className={css.item} aria-current={item.key === current ? "page" : undefined} title={rail ? item.label : undefined}
                onClick={variant === "drawer" ? props.onClose : undefined}>
                {item.icon && <span className={css.itemIcon} aria-hidden="true">{item.icon}</span>}
                <span className={css.itemLabel}>{item.label}</span>
                {item.badge && <span className={css.badge}>{item.badge}<span className="sr-only"> {item.badgeLabel ?? "menunggu"}</span></span>}
              </Link>
            </li>)}
          </ul>
        </div>;
      })}
    </nav>
    <div className={css.filler} />
    {(footerLinks.length > 0 || footer) && <ul className={css.footer}>
      {footerLinks.map(link => {
        const inner = <>
          {link.icon && <span className={css.itemIcon} aria-hidden="true">{link.icon}</span>}
          <span className={css.itemLabel}>{link.label}{link.external && <span className="sr-only"> (tab baru)</span>}</span>
        </>;
        return <li key={link.key ?? link.href}>{link.external
          ? <a href={link.href} className={css.item} title={rail ? link.label : undefined} target="_blank" rel="noopener noreferrer">{inner}</a>
          : <Link href={link.href} className={css.item} title={rail ? link.label : undefined}>{inner}</Link>}</li>;
      })}
      {footer && <li>{footer}</li>}
    </ul>}
  </div>;
}

/**
 * The console frame: a grey canvas, the sidebar on it (collapsible to an icon rail, remembered on
 * this device), and the page in one white panel. Below 1024 px the sidebar becomes a drawer from a
 * 64 px bar. Ctrl/⌘+K opens the search over the menu.
 */
export function ConsoleShell(props: ConsoleShellProps) {
  const { theme = "admin", area, person, groups, current, pageTitle, footerLinks = [], footer, searchItems = [], searchPlaceholder, storageKey, wide = false, menu = true, className, children } = props;
  const [collapsedFlag, setCollapsedFlag] = useStoredValue(`console-sidebar:${storageKey ?? area}`, "0", ["0", "1"] as const);
  const collapsed = collapsedFlag === "1";
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    if (drawerOpen && !dialog.open) dialog.showModal();
    if (!drawerOpen && dialog.open) { dialog.close(); opener.current?.focus(); }
  }, [drawerOpen]);

  const openPalette = useCallback(() => { setDrawerOpen(false); setPaletteOpen(true); }, []);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k") { event.preventDefault(); openPalette(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPalette]);

  const paletteItems = useMemo<PaletteItem[]>(() => {
    const seen = new Set<string>();
    const all: PaletteItem[] = [
      ...groups.flatMap(group => group.items.map(item => ({ key: `nav-${item.key}`, label: item.label, href: item.href, sub: group.label, icon: item.icon }))),
      ...searchItems.map(item => ({ ...item, key: `extra-${item.key}` })),
      ...(props.back ? [{ key: "back", label: props.back.label, href: props.back.href, icon: props.back.icon }] : []),
      ...footerLinks.map(link => ({ key: `link-${link.key ?? link.href}`, label: link.label, href: link.href, icon: link.icon, external: link.external })),
    ];
    return all.filter(item => { const id = `${item.label}|${item.href}`; if (seen.has(id)) return false; seen.add(id); return true; });
  }, [groups, searchItems, footerLinks, props.back]);

  const here = groups.flatMap(group => group.items).find(item => item.key === current);
  const waiting = groups.some(group => group.items.some(item => item.badge));
  const side = {
    ...props,
    folded,
    onFold: (label: string) => setFolded(previous => { const next = new Set(previous); if (next.has(label)) next.delete(label); else next.add(label); return next; }),
    onSearch: openPalette,
  };

  return <div className={[css.shell, css.canvas, consoleThemeClass(theme), className ?? ""].filter(Boolean).join(" ")} data-collapsed={collapsed} data-menu={menu ? "on" : "off"}>
    <a href="#main" className={css.skip}>Langsung ke isi</a>
    <header className={css.topbar}>
      {menu ? <button ref={opener} type="button" className={css.burger} aria-label={`Menu ${area}`} aria-haspopup="dialog" aria-expanded={drawerOpen} onClick={() => setDrawerOpen(true)}>
        <Menu size={22} aria-hidden="true" />{waiting && <span className={css.burgerDot} aria-hidden="true" />}
      </button> : props.logo && <span className={css.logo} aria-hidden="true">{props.logo}</span>}
      <span className={css.topText}><small>{area}</small><strong>{pageTitle ?? here?.label ?? area}</strong></span>
      {menu ? person && <Avatar name={person.name} photo={person.photo} size={36} /> : <div className={css.topActions}>
        {footerLinks.map(link => <Link key={link.key ?? link.href} href={link.href} className={css.item} title={link.label}>
          {link.icon && <span className={css.itemIcon} aria-hidden="true">{link.icon}</span>}<span className={css.itemLabel}>{link.label}</span>
        </Link>)}
        {footer}
        {person && <Avatar name={person.name} photo={person.photo} size={36} />}
      </div>}
    </header>
    {menu && <aside className={css.sidebar}>
      <Side {...side} variant="column" rail={collapsed} onCollapse={() => setCollapsedFlag(collapsed ? "0" : "1")} />
    </aside>}
    {menu && <dialog ref={drawer} className={css.drawer} aria-label={`Menu ${area}`}
      onCancel={event => { event.preventDefault(); setDrawerOpen(false); }}
      onClick={event => { if (event.target === drawer.current) setDrawerOpen(false); }}>
      {drawerOpen && <div className={css.drawerInner}><Side {...side} variant="drawer" rail={false} onClose={() => setDrawerOpen(false)} /></div>}
    </dialog>}
    <main id="main" className={css.panel} tabIndex={-1}>
      <div className={`${css.panelBody} ${wide ? css.panelWide : ""}`}>{children}</div>
    </main>
    <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} items={paletteItems} placeholder={searchPlaceholder} />
  </div>;
}
