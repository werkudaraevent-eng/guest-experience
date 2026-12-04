import type { CSSProperties, ReactNode } from "react";
import css from "./admin-samping.module.css";

/** Small parts shared by the prototype's pages. */
export function Pill({ tone, children }: { tone: string; children: ReactNode }) { return <span className={css.pill} data-tone={tone}>{children}</span>; }

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const letters = name.replace(/^Contoh /, "").split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  return <span className={css.avatar} style={{ "--size": `${size}px` } as CSSProperties} aria-hidden="true">{letters}</span>;
}
