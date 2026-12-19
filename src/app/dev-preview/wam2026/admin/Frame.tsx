import type { ReactNode } from "react";
import admin from "@/components/admin/admin.module.css";
import { WamAcaraNav } from "@/components/admin/wam-acara/WamAcaraNav";
import type { WamAcaraSectionKey } from "@/components/admin/wam-acara/sections";
import { AdminPreviewLinkRouter } from "./PreviewLinkRouter";

/**
 * Admin WAM 2026's real console frame (menu, white panel) around one of its pages, for the dev-preview
 * pages (no sign-in; the pages are 404 in production).
 */
export function AdminPreviewFrame({ current, children }: { current: WamAcaraSectionKey; children: ReactNode }) {
  return <AdminPreviewLinkRouter>
    <WamAcaraNav current={current} className={admin.shell} personName="Admin Contoh">{children}</WamAcaraNav>
  </AdminPreviewLinkRouter>;
}

/** ?migrasi=belum, ?isi=kosong from a dev-preview page's search params. */
export const previewFlags = (params: Record<string, string | undefined>) => ({ waiting: params.migrasi === "belum", empty: params.isi === "kosong" });
