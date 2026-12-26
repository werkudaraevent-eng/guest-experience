import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import css from "./home-head.module.css";

/**
 * The head row every module card on Beranda shares (owner, 26 Dec 2026): its icon and name on the left, an optional
 * short note and the chevron on the right. The card under it is one link, so nothing here is pressable. What a card
 * shows below its head is its own; only this row is the same everywhere.
 */
export function HomeHead({ icon, title, note }: { icon: ReactNode; title: ReactNode; note?: ReactNode }) {
  return <span className={css.head}>
    <span className={css.name}>{icon}<span>{title}</span></span>
    <span className={css.end}>{note}<ChevronRight aria-hidden className={css.chevron} /></span>
  </span>;
}
