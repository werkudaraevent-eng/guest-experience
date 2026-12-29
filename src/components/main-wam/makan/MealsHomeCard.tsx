"use client";

import { Clock, Lock } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { fullDayTime } from "@/components/main-wam/pilihan/time";
import { Button, Card, Pill } from "@/components/main-wam/ui";
import { mealsDone, type MealsView } from "@/lib/main-wam/makan";
import { mainWamPath } from "@/lib/routes";
import css from "./meals.module.css";

/** Beranda's card for the meal vote: what it is for, until when, how far I am, and one button. Closed: what I chose stays one tap away. */
export function MealsHomeCard({ meals }: { meals: MealsView }) {
  const t = useT();
  const { lang } = useLang();
  const { menu, closed } = meals;
  const done = mealsDone(menu, meals.picks);
  const all = done === menu.length;
  const again = Object.keys(meals.again).length > 0;
  const picture = menu.flatMap(meal => meal.groups).flatMap(group => group.options).find(option => option.image)?.image;
  const words = !closed && again ? { title: t("makan.card.againTitle"), action: t("makan.card.again") } : closed ? { title: t("makan.card.closedTitle"), action: t("makan.card.view") }
    : all ? { title: t("makan.card.doneTitle"), action: t("makan.card.change") }
      : { title: t("makan.card.title"), action: done ? t("makan.card.continue") : t("makan.card.pick") };
  return <Card as="article" aria-labelledby="mw-makan-kartu">
    <div className={css.home}>
      <div className={css.homeHead}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small static file */}
        {picture && <img src={picture} alt="" width={72} height={72} decoding="async" className={css.receiptPhoto} />}
        <div className={css.receiptText}>
          <h2 id="mw-makan-kartu" className={css.homeTitle}>{words.title}</h2>
          <p className={css.receiptMore}>{all || closed ? t("makan.savedCount", { n: done, m: menu.length }) : again ? t("makan.card.againBody") : t("makan.card.body")}</p>
        </div>
      </div>
      <Pill icon={closed ? <Lock /> : <Clock />}>{meals.closed ? t("makan.closed.title") : t("makan.until", { when: fullDayTime(meals.closesAt, lang) })}</Pill>
      {done > 0 && !all && !meals.closed && <p className={css.receiptMore}>{t("makan.savedCount", { n: done, m: menu.length })}</p>}
      <Button block variant={all || meals.closed ? "secondary" : undefined} href={mainWamPath.meals}>{words.action}</Button>
    </div>
  </Card>;
}
