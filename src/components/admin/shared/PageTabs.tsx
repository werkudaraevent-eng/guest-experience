"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** A row of page tabs that scrolls sideways; the current one is brought into view on a narrow screen. */
export function PageTabs({ className, label, children }: { className: string; label: string; children: ReactNode }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const row = nav.current;
    const here = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !here) return;
    row.scrollLeft = Math.max(0, here.offsetLeft - (row.clientWidth - here.offsetWidth) / 2);
  }, []);
  return <nav ref={nav} className={className} aria-label={label}>{children}</nav>;
}
