import { BedDouble, Laptop, TrainFront, Trash2, Utensils, type LucideIcon } from "lucide-react";
import { SOURCE_SWATCH, type SourceKey } from "@/lib/main-wam/peserta/carbon";
import css from "./karbon.module.css";

const ICON: Record<SourceKey, LucideIcon> = { hotel: BedDouble, perjalanan: TrainFront, makan: Utensils, perangkat: Laptop, sampah: Trash2 };

/** The round icon before something counted, in the colour its source has in the bar (owner, 26 Dec 2026: icons, so the page is livelier). `icon`: the thing's own picture (a bottle), else its source's. Decoration: the words beside it say the same. */
export function SourceIcon({ of, icon, small }: { of: SourceKey; icon?: LucideIcon; small?: boolean }) {
  const Icon = icon ?? ICON[of];
  return <span className={css.sourceIcon} data-swatch={SOURCE_SWATCH[of]} data-small={small || undefined} aria-hidden><Icon /></span>;
}
