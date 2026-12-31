"use client";

import dynamic from "next/dynamic";
import type { CardSummary } from "@/lib/pra-wam/card-face";
import { useT } from "@/components/main-wam/i18n";
import css from "./figure-card.module.css";

/** Drawn on a canvas with Pra WAM's own two fonts: its code and fonts load only where a card shows, after the screen. */
const CardImage = dynamic(() => import("@/components/pra-wam/colleagues/CardImage").then(module => module.CardImage), { ssr: false });

/** The card's picture in a 4:5 box; `eager` false draws it once it is near the screen (a list). */
export function CardArt({ card, alt, scale, eager = true }: { card: CardSummary; alt: string; scale: number; eager?: boolean }) {
  return <span className={css.art} style={{ backgroundColor: card.face.colors[1] }}><CardImage card={card.face} alt={alt} scale={scale} eager={eager} /></span>;
}

/** The whole card, as in Pra WAM: on a profile (a roommate's, or one opened from Kartu tokoh). The picture carries the name, kind and level; the alt text says them. */
export function FigureCardPicture({ card }: { card: CardSummary }) {
  const t = useT();
  return <div className={css.whole}><CardArt card={card} alt={t("peserta.room.cardAlt", { name: card.name, kind: card.kind, tier: card.tier })} scale={0.6} /></div>;
}
