"use client";

import { useId } from "react";
import { ListChecks } from "lucide-react";
import type { HomeCountdown } from "@/lib/main-wam/peserta/home";
import { useT } from "@/components/main-wam/i18n";
import { Button, Card, EyebrowLabel } from "@/components/main-wam/ui";
import css from "./beranda.module.css";

/**
 * Beranda before the first day (H-minus, FigCraft 7672), in the slide's place: one Vermilion KV card (same background
 * as the Sekarang card) with "WERKUDARA ANNUAL MEETING", the count ("21 hari lagi", "Besok" the day before) and the venue
 * with the event's days; under a hairline, Persiapan berangkat as Agenda shows it (owner 24 Dec 2026): the Persiapan
 * agenda's title, its place line ("Di rumah · selesaikan sebelum 3 Januari") and the ticks so far, with one button
 * to its checklist (Detail sesi). Module Ceklis off, or no Persiapan agenda with a checklist: the same part leads to Perjalanan.
 */
export function CountdownHero({ countdown }: { countdown: HomeCountdown }) {
  const t = useT();
  const titleId = useId();
  const { prep } = countdown;
  const ceklis = prep?.kind === "ceklis" ? prep : null;
  return <Card as="article" className={`${css.now} ${css.countdown}`}>
    <EyebrowLabel className={css.countdownEyebrow}>{t("peserta.hminus.eyebrow")}</EyebrowLabel>
    <h2 className={css.countdownTitle}>{countdown.days === 1 ? t("fmt.tomorrow") : t("fmt.inDays", { n: countdown.days })}</h2>
    <p className={css.countdownLine}>{`${countdown.venue} · ${countdown.dates}`}</p>
    {prep && <div className={css.prep}>
      <div className={css.prepText}>
        <h3 id={titleId} className={css.prepTitle}>{ceklis ? ceklis.title : t("peserta.hminus.prepTitle")}</h3>
        <span className={css.prepSub}>{ceklis ? ceklis.place ?? t("peserta.hminus.prepSub") : t("peserta.hminus.prepSubTravel")}</span>
        {ceklis && ceklis.total > 0 && <span className={css.metaItem}><ListChecks aria-hidden />
          <span>{ceklis.done >= ceklis.total ? t("ceklis.ready") : t("ceklis.progress", { done: ceklis.done, total: ceklis.total })}</span>
        </span>}
      </div>
      <Button variant="secondary" block href={prep.href} className={css.prepBtn} aria-describedby={titleId}>{t("peserta.hminus.prepOpen")}</Button>
    </div>}
  </Card>;
}
