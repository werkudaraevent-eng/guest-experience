"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, House, ImageUp, Images, UserRound, type LucideIcon } from "lucide-react";
import type { FieldView } from "@/lib/main-wam/access";
import { mainWamTabsFor, type MainWamTab } from "@/lib/main-wam/screen";
import { localizeMainWamHref } from "@/lib/main-wam/takeover";
import { useT } from "@/components/main-wam/i18n";
import { Badge } from "../ui/Status";
import { cx } from "../ui/Pressable";
import css from "./shell.module.css";

const ICONS: Record<ReturnType<typeof mainWamTabsFor>[number]["icon"], LucideIcon> = { house: House, "calendar-days": CalendarDays, images: Images, "user-round": UserRound, "image-up": ImageUp, "clipboard-list": ClipboardList };

export type TabBadges = Partial<Record<MainWamTab, number | "dot">>;

/** What a badge adds to the tab's spoken name. */
function badgeWords(badge: number | "dot" | undefined, t: ReturnType<typeof useT>): string {
  if (badge === undefined || badge === 0) return "";
  return badge === "dot" ? t("shell.badgeDot") : t("shell.badgeCount", { n: badge });
}

/**
 * The floating bottom menu (DS #4, revisi 16 Nov; melayang 29 Des): Beranda · Agenda · Momen · Saya, and for whoever runs the event a fifth at the right end: Monitoring (panitia) or Lapangan (Navigator WAM, with Unggah before it).
 * Addresses from mainWamTabs (src/lib/main-wam/screen.ts, built on mainWamPath); the lit tab comes
 * from the address (the shell passes `current`), aria-current="page". Links are next/link: no full
 * reload, prefetched.
 */
export function BottomNav({ current, badges = {}, field = null, className }: {
  current: MainWamTab | null;
  /** Draw the tabs of this view. */
  field?: FieldView | null;
  badges?: TabBadges;
  className?: string;
}) {
  const pathname = usePathname();
  const t = useT();
  const tabs = mainWamTabsFor(field);
  const lit = tabs.findIndex(tab => tab.key === current);
  return <nav aria-label={t("shell.nav")} className={cx(css.nav, className)} data-lit={lit >= 0 ? "" : undefined} data-many={tabs.length > 4 ? "" : undefined}
    style={{ ["--nav-tabs" as string]: tabs.length, ["--nav-tab" as string]: Math.max(lit, 0) }}>
    {tabs.map(tab => {
      const Icon = ICONS[tab.icon];
      const badge = badges[tab.key];
      const words = badgeWords(badge, t);
      const label = t(`shell.tab.${tab.key === "panitia" && field ? field : tab.key}`);
      return <Link key={tab.key} href={localizeMainWamHref(tab.href, pathname)} className={css.item} aria-current={tab.key === current ? "page" : undefined} aria-label={words ? `${label}${words}` : undefined}>
        <span className={css.ind}>
          <Icon aria-hidden />
          {badge !== undefined && badge !== 0 && <Badge className={css.badge} dot={badge === "dot"} count={typeof badge === "number" ? badge : undefined} />}
        </span>
        <span className={css.label}>{label}</span>
      </Link>;
    })}
  </nav>;
}
