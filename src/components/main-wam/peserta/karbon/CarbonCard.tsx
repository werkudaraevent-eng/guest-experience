"use client";

import type { CSSProperties } from "react";
import { Leaf } from "lucide-react";
import type { PersonalCarbonView } from "@/lib/main-wam/peserta/carbon-saya";
import { mainWamPath } from "@/lib/routes";
import { useT } from "@/components/main-wam/i18n";
import { Card } from "@/components/main-wam/ui";
import { HomeHead } from "../beranda/HomeHead";
import css from "./carbon-card.module.css";

/** The ring's circle is 100 round, so a source's percentage is its length. */
const R = 100 / (2 * Math.PI);

/**
 * Beranda's Jejak karbon card (the person's OWN footprint, "perkiraanmu"; the page has the whole event below), for
 * everyone while the module is on: the green card. The total stands inside a ring cut by where it comes from, and the
 * same sources stand beside it as words with their percentage. Nothing counted yet: one line, "Perkiraan belum
 * tersedia", no figure, no ring. The whole card is one link to the page.
 */
export function CarbonCard({ view, from }: { view: PersonalCarbonView; /** Where the page's back goes: Beranda (default) or Saya. */ from?: "saya" }) {
  const t = useT();
  return <Card className={css.card} href={mainWamPath.carbon(from)}>
    <HomeHead icon={<Leaf aria-hidden />} title={t("peserta.carbon.card.short")} />
    {view.kind === "ada"
      ? <span className={css.body}>
        <span className={css.dial}>
          <Ring sources={view.sources} />
          <span className={css.figure}><b className={css.number}>{view.total.value}</b> <span className={css.unit}>{view.total.unit}</span></span>
        </span>{" "}
        <span className={css.side}>
          <span className={css.note}>{t("peserta.carbon.card.estimate")}</span>{" "}
          <ul className={css.sources}>
            {view.sources.map(source => <li key={source.key} className={css.source} data-swatch={source.swatch}>
              <i aria-hidden /><span className={css.name}>{source.title}</span> <span className={css.percent}>{source.percent > 0 ? `${source.percent}%` : "<1%"}</span>
            </li>)}
          </ul>
        </span>
      </span>
      : <span className={css.note}>{t("peserta.carbon.card.waiting")}</span>}
  </Card>;
}

/** The sources as arcs of one ring, in the legend's order and colours. Decoration: the legend says it in words. */
function Ring({ sources }: { sources: (PersonalCarbonView & { kind: "ada" })["sources"] }) {
  // Rounded percentages can add up to 99 or 101; the ring always closes.
  const sum = sources.reduce((total, source) => total + source.percent, 0) || 1;
  const gap = sources.filter(source => source.percent > 0).length > 1 ? 1.5 : 0;
  const arcs = sources.map((source, index) => ({ source, length: (source.percent / sum) * 100, start: (sources.slice(0, index).reduce((total, before) => total + before.percent, 0) / sum) * 100 }));
  return <svg viewBox="0 0 36 36" className={css.ring} aria-hidden focusable="false">
    {arcs.map(({ source, length, start }) => length > 0 && <circle key={source.key} cx="18" cy="18" r={R} data-swatch={source.swatch}
      style={{ "--arc": Math.max(0.5, length - gap), "--start": -start } as CSSProperties} />)}
  </svg>;
}
