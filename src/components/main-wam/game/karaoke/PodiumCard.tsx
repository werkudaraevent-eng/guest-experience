"use client";

import { GroupBadge, Pill } from "@/components/main-wam/ui";
import { isWholePodium, percentText, type Podium } from "@/lib/main-wam/karaoke";
import { useGameWords } from "../useGameWords";
import css from "../game.module.css";

/** The podium on a participant's phone: the places the stage screen has told, best first, each with the result of all its votes in percent. */
export function PodiumCard({ podium }: { podium: Podium }) {
  const { t, locale } = useGameWords("karaoke");
  return (
    <section className={css.card} aria-label="Podium" aria-live="polite">
      <h2 className={css.heading}>{isWholePodium(podium) ? "Podium" : t("karaoke.ranking")}</h2>
      {!isWholePodium(podium) && <p className={css.body}>{t("karaoke.podium.each", { n: podium.count })}</p>}
      {podium.rows.length > 0 && (
        <ol className={css.turnList}>
          {podium.rows.map(row => (
            <li key={row.position} className={css.turnRow}>
              <GroupBadge number={row.number} size="s" />
              <span className={`${css.turnName} ${css.turnGrow}`}>{row.name}{row.percent !== null && <span className={css.turnTime}>{percentText(row.percent, locale)}</span>}</span>
              <Pill tone={row.rank === 1 ? "primary" : "neutral"}>{t(row.rank <= 3 ? "karaoke.champion" : "karaoke.rank", { n: row.rank })}</Pill>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
