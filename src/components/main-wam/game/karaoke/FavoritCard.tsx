"use client";

import { Heart } from "lucide-react";
import { favoritNames, percentText, type Favorit } from "@/lib/main-wam/karaoke";
import { useGameWords } from "../useGameWords";
import css from "../game.module.css";

/** The favourite of the second round on a participant's phone, once the stage screen has told it. */
export function FavoritCard({ favorit: { winners } }: { favorit: Favorit }) {
  const { t, locale } = useGameWords("karaoke");
  return (
    <section className={css.card} aria-label={t("karaoke.favorit")} aria-live="polite">
      <div className={css.row}>
        <h2 className={css.heading}>{t("karaoke.favorit")}: {favoritNames(winners, locale)}</h2>
        <Heart size={20} aria-hidden />
      </div>
      <p className={css.body}>{t(winners.length > 1 ? "karaoke.favorit.scoreEach" : "karaoke.favorit.score", { percent: percentText(winners[0].percent, locale) })}</p>
    </section>
  );
}
