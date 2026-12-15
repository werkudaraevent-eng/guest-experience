"use client";

import { ChevronRight } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { Card } from "@/components/main-wam/ui";
import { RADIUS_M, type LocalPoint } from "@/lib/main-wam/peta/geo";
import { mainWamPath } from "@/lib/routes";
import css from "./peta.module.css";

/**
 * Beranda's card "Sekitar hotel · 3 km" (KONTRAK 47): a neutral card (no colour of its own, no brackets, so it adds no noise next to the carousel),
 * with a small thumbnail of the 3 km circle (the three rings, a dot per place, the hotel in the middle) and one line saying how many places there are.
 * The whole card is one link to the map. Nothing about the map's data is drawn here beyond the dots.
 */
export function PetaCard({ points, count }: { points: LocalPoint[]; count: number }) {
  const t = useT();
  return <Card className={css.tile} href={mainWamPath.map()} aria-label={t("peta.card.open")}>
    <span className={css.tileThumb} aria-hidden>
      <svg viewBox={`${-RADIUS_M} ${-RADIUS_M} ${RADIUS_M * 2} ${RADIUS_M * 2}`} focusable="false">
        <circle className={css.thumbRing} r={RADIUS_M - 35} />
        <circle className={css.thumbRing} r={2000} />
        <circle className={css.thumbRing} r={1000} />
        {points.map((point, index) => <circle key={index} className={css.thumbDot} cx={point.x} cy={point.y} r={170} />)}
        <circle className={css.thumbHotel} r={330} />
      </svg>
    </span>
    <span className={css.tileText}>
      <span className={css.tileTitle}>{t("peta.card.title")}</span>
      <span className={css.tileSub}>{t("peta.card.sub", { n: count })}</span>
    </span>
    <ChevronRight className={css.tileChevron} aria-hidden />
  </Card>;
}
