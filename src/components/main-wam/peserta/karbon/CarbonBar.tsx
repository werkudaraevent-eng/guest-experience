import type { CSSProperties } from "react";
import type { CarbonSourceView } from "@/lib/main-wam/peserta/carbon";
import css from "./karbon.module.css";

const SWATCH = { 1: css.seg1, 2: css.seg2, 3: css.seg3, 4: css.seg4, 5: css.seg5 } as const;
export const swatchClass = (swatch: CarbonSourceView["swatch"]) => SWATCH[swatch];

/** The stacked bar: one segment per source, 2 px apart, colours --mw-chart-emisi-1…3 the gold accent for a person's devices, neutral for waste. `tall` = the page's (16). */
export function CarbonBar({ sources, tall, label }: { sources: CarbonSourceView[]; tall?: boolean; /** Said in words; without it the bar is decoration (the legend or the rows say it). */ label?: string }) {
  return <div className={`${css.bar} ${tall ? css.barTall : ""}`} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
    {sources.map(source => <span key={source.key} className={`${css.seg} ${SWATCH[source.swatch]}`} style={{ "--share": source.percent } as CSSProperties} />)}
  </div>;
}
