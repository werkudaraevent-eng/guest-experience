"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import s from "./sheet.module.css";

export { s as sheetCss };

/**
 * A side panel on a wide screen, a sheet from the bottom on a phone (docs/standar-admin.md). Esc closes it. `wide` (10 Dec 2026,
 * Admin Hosting's visit): about 70% of a computer screen, for a detail with much to read.
 */
export function Sheet({ title, onClose, wide = false, children }: { title: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  useEffect(() => {
    const onKey = (key: KeyboardEvent) => { if (key.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return <div className={s.layer}>
    <div className={s.backdrop} onClick={onClose} aria-hidden="true" />
    <div className={s.sheet} data-wide={wide || undefined} role="dialog" aria-modal="true" aria-label={title}>
      <header className={s.sheetHead}><strong>{title}</strong><button type="button" className={s.close} onClick={onClose} aria-label="Tutup"><X size={18} aria-hidden="true" /></button></header>
      <div className={s.sheetBody}>{children}</div>
    </div>
  </div>;
}
