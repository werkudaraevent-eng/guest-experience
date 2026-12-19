import type { ReactNode } from "react";
import { Crown } from "lucide-react";
import { ConsoleLogoutButton, ConsoleShell, type ConsoleLink, type ConsoleNavGroup } from "@/components/console";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { ADMIN_HOME, ADMIN_LOGIN, ADMIN_LOGOUT_API, SUPER_ADMIN_HOME } from "@/lib/routes";
import { wamAcaraGroups, wamAcaraMenuKey, wamAcaraSection, wamAcaraSections, type WamAcaraSectionKey } from "./sections";

/** Admin WAM 2026's menu from wamAcaraSections. */
export function wamAcaraNavGroups(): ConsoleNavGroup[] {
  return wamAcaraGroups().map(group => ({
    label: group.label,
    items: group.sections.map(section => {
      const Icon = section.icon;
      return { key: section.key, label: section.label, href: section.href, icon: <Icon size={20} /> };
    }),
  }));
}

/**
 * Every Admin WAM 2026 page in the console frame: its sections, the way back to Menu utama, Super admin
 * for the super admin, and Keluar (no links to the Pra WAM admin since 3 Dec 2026). Ctrl K
 * finds the tab-only pages too (Kamar, Kuis live).
 */
export function WamAcaraNav({ current, superAdmin = false, wide = false, className, children, personName }: {
  current: WamAcaraSectionKey; superAdmin?: boolean;
  wide?: boolean; className?: string; children: ReactNode; personName?: string;
}) {
  const footerLinks: ConsoleLink[] = [
    ...(superAdmin ? [{ key: "super", label: "Super admin", href: SUPER_ADMIN_HOME, icon: <Crown size={20} /> }] : []),
  ];
  const tabs = wamAcaraSections.filter(section => section.owner).map(section => {
    const Icon = section.icon;
    return { key: section.key, label: section.label, href: section.href, sub: wamAcaraSection(section.owner!).label, icon: <Icon size={20} /> };
  });
  return <ConsoleShell theme="wam2026" back={{ label: "Menu utama", href: ADMIN_HOME }} area={WAM_EVENT_ADMIN_LABEL} storageKey="admin-wam-acara" className={className} wide={wide}
    person={{ name: personName ?? (superAdmin ? "Super admin" : "Admin"), sub: "Werkudara" }}
    groups={wamAcaraNavGroups()} current={wamAcaraMenuKey(current)} pageTitle={wamAcaraSection(wamAcaraMenuKey(current)).label}
    footerLinks={footerLinks} searchItems={tabs}
    footer={<ConsoleLogoutButton endpoint={ADMIN_LOGOUT_API} redirectTo={ADMIN_LOGIN} />}>
    {children}
  </ConsoleShell>;
}
