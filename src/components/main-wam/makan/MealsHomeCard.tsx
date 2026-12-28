"use client";

import { Clock, Lock } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { fullDayTime } from "@/components/main-wam/pilihan/time";
import { Button, Card, Pill } from "@/components/main-wam/ui";
import { MEALS, mealsDone, type MealsView } from "@/lib/main-wam/makan";
import { mainWamPath } from "@/lib/routes";
import css from "./meals.module.css";

/** Beranda's card for the meal vote: what it is for, until when, how far I am, and one button. Closed: what I chose stays one tap away. */
export function MealsHomeCard({ meals }: { meals: MealsView }) {
  const t = useT();
  const { lang } = useLang();
  const done = mealsDone(meals.picks);
  const all = done === MEALS.length;
  const words = meals.closed ? { title: t("makan.card.closedTitle"), action: t("makan.card.view") }
    : all ? { title: t("makan.card.doneTitle"), action: t("makan.card.change") }
      : { title: t("makan.card.title"), action: done ? t("makan.card.continue") : t("makan.card.pick") };
  return <Card as="article" aria-labelledby="mw-makan-kartu">
    <div className={css.home}>
      <div className={css.homeHead}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small static file */}
        <img src="/wam/makan/nasi-campur-ayam.webp" alt="" width={72} height={72} decoding="async" className={css.receiptPhoto} />
        <div className={css.receiptText}>
          <h2 id="mw-makan-kartu" className={css.homeTitle}>{words.title}</h2>
          <p className={css.receiptMore}>{all || meals.closed ? t("makan.savedCount", { n: done, m: MEALS.length }) : t("makan.card.body")}</p>
        </div>
      </div>
      <Pill icon={meals.closed ? <Lock /> : <Clock />}>{meals.closed ? t("makan.closed.title") : t("makan.until", { when: fullDayTime(meals.closesAt, lang) })}</Pill>
      {done > 0 && !all && !meals.closed && <p className={css.receiptMore}>{t("makan.savedCount", { n: done, m: MEALS.length })}</p>}
      <Button block variant={all || meals.closed ? "secondary" : undefined} href={mainWamPath.meals}>{words.action}</Button>
    </div>
  </Card>;
}
