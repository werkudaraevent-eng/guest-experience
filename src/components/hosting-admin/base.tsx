"use client";

import { createContext, useContext, type ReactNode } from "react";
import { hostingAdminHref, HOSTING_ADMIN_BASE, type HostingAdminSectionKey } from "./sections";

/**
 * Where Admin Hosting's links point (9 Dec 2026): the real pages at /admin/hosting, or the prototype
 * at /dev-preview/hosting-admin (the default). The parts read it, so one set of parts serves both.
 */
const BaseContext = createContext(HOSTING_ADMIN_BASE);
export function HostingAdminLinks({ base, children }: { base: string; children: ReactNode }) {
  return <BaseContext.Provider value={base}>{children}</BaseContext.Provider>;
}
export function useHostingAdminHref() {
  const base = useContext(BaseContext);
  return (key: HostingAdminSectionKey, extra = "") => hostingAdminHref(key, extra, base);
}
