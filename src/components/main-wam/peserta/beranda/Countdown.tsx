"use client";

import { ChevronRight, CircleCheck } from "lucide-react";
import type { HomeCountdown } from "@/lib/main-wam/peserta/home";
import { useT } from "@/components/main-wam/i18n";
import { Card, CardHead, EyebrowLabel } from "@/components/main-wam/ui";
import css from "./beranda.module.css";

/**
 * Beranda before the first day (H-minus, FigCraft 7672), in the slide's place: the Vermilion KV hero (same background
 * as the Sekarang card) with "WERKUDARA ANNUAL MEETING", the count ("21 hari lagi", "Besok" the day before) and the venue
 * with the event's days, then the white card Persiapan berangkat (the checklist of a Persiapan agenda, or Perjalanan
 * when module Ceklis is off or no agenda has one).
 */
export function CountdownHero({ countdown }: { countdown: HomeCountdown }) {
  const t = useT();
  return <Card as="article" className={`${css.now} ${css.countdown}`}>
    <EyebrowLabel className={css.countdownEyebrow}>{t("peserta.hminus.eyebrow")}</EyebrowLabel>
    <h2 className={css.countdownTitle}>{countdown.days === 1 ? t("fmt.tomorrow") : t("fmt.inDays", { n: countdown.days })}</h2>
    <p className={css.countdownLine}>{`${countdown.venue} · ${countdown.dates}`}</p>
  </Card>;
}

export function PrepCard({ prep }: { prep: HomeCountdown["prep"] }) {
  const t = useT();
  return <Card href={prep.href}>
    <CardHead icon={<CircleCheck />} iconTone="primary" title={t("peserta.hminus.prepTitle")}
      sub={t(prep.kind === "ceklis" ? "peserta.hminus.prepSub" : "peserta.hminus.prepSubTravel")}
      end={<ChevronRight aria-hidden className={css.chevron} />} />
  </Card>;
}
