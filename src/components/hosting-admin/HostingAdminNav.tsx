import type { ReactNode } from "react";
import { Crown, ExternalLink } from "lucide-react";
import { ConsoleLogoutButton, ConsoleShell, type ConsoleLink, type ConsoleNavGroup } from "@/components/console";
import { ADMIN_HOME, ADMIN_LOGIN, ADMIN_LOGOUT_API, SUPER_ADMIN_HOME } from "@/lib/routes";
import { HostingAdminLinks } from "./base";
import { HOSTING_ADMIN_BASE, HOSTING_ADMIN_LABEL, hostingAdminGroups, hostingAdminHref, hostingAdminSection, type HostingAdminSectionKey } from "./sections";

/** Admin Hosting's menu; the badge beside Kunjungan counts visits that need someone's attention. */
export function hostingAdminNavGroups(attention = 0, base = HOSTING_ADMIN_BASE): ConsoleNavGroup[] {
  return hostingAdminGroups().map(group => ({
    label: group.label,
    items: group.sections.map(section => {
      const Icon = section.icon;
      const badge = section.key === "kunjungan" && attention ? { badge: String(attention), badgeLabel: "kunjungan perlu perhatian" } : {};
      return { key: section.key, label: section.label, href: hostingAdminHref(section.key, "", base), icon: <Icon size={20} />, ...badge };
    }),
  }));
}

/** Every Admin Hosting page in the console frame: its sections, the way into the app, the rest of the admin and Keluar. */
export function HostingAdminNav({ current, superAdmin = false, attention = 0, className, children, personName, base = HOSTING_ADMIN_BASE, appHref = "/dev-preview/hosting" }: {
  current: HostingAdminSectionKey; superAdmin?: boolean; attention?: number; className?: string; children: ReactNode; personName?: string;
  /** Where the sections live: the real Admin (/admin/hosting) or the prototype (the default). */
  base?: string;
  /** The way into the phone app. */
  appHref?: string;
}) {
  const footerLinks: ConsoleLink[] = [
    { key: "app", label: "Buka Hosting", href: appHref, icon: <ExternalLink size={20} />, external: true },
    ...(superAdmin ? [{ key: "super", label: "Super admin", href: SUPER_ADMIN_HOME, icon: <Crown size={20} /> }] : []),
  ];
  return <ConsoleShell theme="admin" back={{ label: "Menu utama", href: ADMIN_HOME }} area={HOSTING_ADMIN_LABEL} storageKey="admin-hosting" className={className}
    person={{ name: personName ?? (superAdmin ? "Super admin" : "Admin"), sub: "Werkudara" }}
    groups={hostingAdminNavGroups(attention, base)} current={current} pageTitle={hostingAdminSection(current).label}
    footerLinks={footerLinks}
    footer={<ConsoleLogoutButton endpoint={ADMIN_LOGOUT_API} redirectTo={ADMIN_LOGIN} />}>
    <HostingAdminLinks base={base}>{children}</HostingAdminLinks>
  </ConsoleShell>;
}
