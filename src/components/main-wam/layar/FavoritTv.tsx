"use client";

import { cx } from "@/components/main-wam/ui";
import { FAVORIT_NAME, favoritNames, percentText, type Favorit } from "@/lib/main-wam/karaoke";
import { Badge } from "./TvFrame";
import css from "./tv.module.css";

/** The favourite of the second round, told: the best result, or everyone who shares it. */
export function FavoritBody({ favorit: { winners } }: { favorit: Favorit }) {
  const alone = winners.length === 1, name = favoritNames(winners);
  return (
    <div className={cx(css.main, css.mainWide)}>
      <div className={cx(css.stagePlate, css.reveal)} aria-live="polite">
        <p className={cx(css.plateLabel, css.plateRank)}>{FAVORIT_NAME}</p>
        <div className={css.plateWho}>
          <span className={css.favoritBadges}>{winners.map(team => <Badge key={team.id} group={team.number} size={alone ? "xl" : "l"} />)}</span>
          <h1 className={cx(css.plateName, name.length > 9 && css.plateNameLong)}>{name}</h1>
        </div>
        <p className={cx(css.plateSub, css.plateScore)}>Nilai putaran kedua <b>{percentText(winners[0].percent)}</b>{!alone && " masing-masing"}</p>
      </div>
    </div>
  );
}
