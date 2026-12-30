"use client";

import dynamic from "next/dynamic";
import { ChevronRight } from "lucide-react";
import type { CardSummary } from "@/lib/pra-wam/card-face";
import { useT } from "@/components/main-wam/i18n";
import { Sheet } from "@/components/main-wam/ui";
import css from "./figure-card.module.css";

/** Drawn on a canvas with Pra WAM's own two fonts: its code and fonts load only where a card shows, after the screen. */
const CardImage = dynamic(() => import("@/components/pra-wam/colleagues/CardImage").then(module => module.CardImage), { ssr: false });

/** The card's picture in a 4:5 box; `eager` false draws it once it is near the screen (a list). */
export function CardArt({ card, alt, scale, eager = true }: { card: CardSummary; alt: string; scale: number; eager?: boolean }) {
  return <span className={css.art} style={{ backgroundColor: card.face.colors[1] }}><CardImage card={card.face} alt={alt} scale={scale} eager={eager} /></span>;
}

const wordsOf = (card: CardSummary) => [card.kind, card.tier].filter(Boolean).join(" · ");

/** The whole card, as in Pra WAM: on a roommate's profile, and in the sheet of one's own. The picture carries the name, kind and level; the alt text says them. */
export function FigureCardPicture({ card }: { card: CardSummary }) {
  const t = useT();
  return <div className={css.whole}><CardArt card={card} alt={t("peserta.room.cardAlt", { name: card.name, kind: card.kind, tier: card.tier })} scale={0.6} /></div>;
}

/** Saya: one's own card, small, under the profile card; tapping it opens the whole card. */
export function FigureCardTile({ card, onOpen }: { card: CardSummary; onOpen: () => void }) {
  const t = useT();
  return <button type="button" className={css.tile} onClick={onOpen} aria-haspopup="dialog">
    <span className={css.thumb} aria-hidden><CardArt card={card} alt="" scale={0.25} /></span>
    <span className={css.text}>
      <span className={css.title}>{t("peserta.room.card")}</span>
      <span className={css.sub}>{wordsOf(card)}</span>
    </span>
    <ChevronRight className={css.chevron} aria-hidden />
  </button>;
}

export function FigureCardSheet({ card, open, onClose }: { card: CardSummary; open: boolean; onClose: () => void }) {
  const t = useT();
  return <Sheet open={open} onClose={onClose} title={t("peserta.room.card")}><FigureCardPicture card={card} /></Sheet>;
}
