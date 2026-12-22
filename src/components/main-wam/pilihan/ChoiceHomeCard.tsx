"use client";

import { Clock, Timer } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Button, Card, EyebrowLabel, Pill } from "@/components/main-wam/ui";
import type { ChoiceView } from "@/lib/main-wam/pilihan";
import { mainWamPath } from "@/lib/routes";
import { CountBar } from "./ChoiceScreen";
import { dayTime } from "./time";
import css from "./pilihan.module.css";

/**
 * Beranda's card for an open choice that reached me (P01): "Pilihan dibuka" and the closing time,
 * PILIHAN, the title and the announcement's words, how many have chosen with a bar, and one button:
 * "Pilih sekarang", or "Ubah pilihan" once I answered.
 */
export function ChoiceHomeCard({ choice }: { choice: ChoiceView }) {
  const t = useT();
  const { lang } = useLang();
  const counted = t("pilihan.answeredCount", { n: choice.answered, m: choice.reached });
  return <Card as="article" aria-labelledby={`mw-pilihan-${choice.id}`}>
    <div className={css.home}>
      <div className={css.chips}>
        <Pill tone="primary" icon={<Timer />}>{t("pilihan.open")}</Pill>
        <Pill icon={<Clock />}>{t("pilihan.closesAt", { when: dayTime(choice.closesAt, lang) })}</Pill>
      </div>
      <EyebrowLabel>{t("pilihan.eyebrow")}</EyebrowLabel>
      <h2 id={`mw-pilihan-${choice.id}`} className={css.homeTitle}>{choice.title}</h2>
      {choice.body && <p className={css.text}>{choice.body}</p>}
      <div className={css.homeCount}>
        <p className={css.homeCountText}>{counted}</p>
        <CountBar value={choice.answered} max={choice.reached} />
      </div>
      <Button block href={mainWamPath.choice(choice.id)}>{choice.answeredAt ? t("pilihan.change") : t("pilihan.pickNow")}</Button>
    </div>
  </Card>;
}
