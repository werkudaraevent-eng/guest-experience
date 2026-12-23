"use client";

import { ChevronRight, Shirt } from "lucide-react";
import { DRESSCODE_THUMBS } from "@/lib/main-wam/dresscode";
import { mainWamPath } from "@/lib/routes";
import { useT } from "@/components/main-wam/i18n";
import { Card, CardHead } from "@/components/main-wam/ui";
import css from "./dresscode-card.module.css";

/**
 * Beranda before the event (H-minus, locked prototype 23 Des 2026): the card "Dresscode dan bawaan" under Persiapan
 * berangkat, with one photo each of Karaoke, Sport and Award Night, to the menu. Self-contained: no props.
 */
export function DresscodeCard() {
  const t = useT();
  return <Card href={mainWamPath.dresscode()}>
    <CardHead icon={<Shirt />} iconTone="primary" title={t("dresscode.screen")} sub={t("dresscode.home.sub")}
      end={<span className={css.end}>
        <span className={css.thumbs} aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element -- small static local photos under /wam */}
          {DRESSCODE_THUMBS.map(src => <img key={src} src={src} width={34} height={44} alt="" />)}
        </span>
        <ChevronRight aria-hidden className={css.chevron} />
      </span>} />
  </Card>;
}
