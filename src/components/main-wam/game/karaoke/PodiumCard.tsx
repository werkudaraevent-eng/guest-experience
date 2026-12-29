import { GroupBadge, Pill } from "@/components/main-wam/ui";
import { placeLabel } from "@/lib/main-wam/award-night";
import { isWholePodium, percentText, type Podium } from "@/lib/main-wam/karaoke";
import css from "../game.module.css";

/** The podium on a participant's phone: the places the stage screen has told, best first, each with the result of all its votes in percent. */
export function PodiumCard({ podium }: { podium: Podium }) {
  return (
    <section className={css.card} aria-label="Podium" aria-live="polite">
      <h2 className={css.heading}>{isWholePodium(podium) ? "Podium" : "Peringkat"}</h2>
      {!isWholePodium(podium) && <p className={css.body}>Dibuka satu per satu di layar panggung, mulai dari peringkat {podium.count}.</p>}
      {podium.rows.length > 0 && (
        <ol className={css.turnList}>
          {podium.rows.map(row => (
            <li key={row.position} className={css.turnRow}>
              <GroupBadge number={row.number} size="s" />
              <span className={`${css.turnName} ${css.turnGrow}`}>{row.name}{row.percent !== null && <span className={css.turnTime}>{percentText(row.percent)}</span>}</span>
              <Pill tone={row.rank === 1 ? "primary" : "neutral"}>{placeLabel(row.rank)}</Pill>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
