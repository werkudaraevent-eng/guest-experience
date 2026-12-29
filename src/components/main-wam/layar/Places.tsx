import { cx } from "@/components/main-wam/ui";
import { Badge } from "./TvFrame";
import css from "./tv.module.css";

export type PlaceRow = { position: number; rank: number; number: number; name: string; note?: string };

/** Every place of a ranking being told from the last one up; the ones not told yet stay empty. */
export function Places({ rows, count, latest, label }: { rows: readonly PlaceRow[]; count: number; latest?: number; label: string }) {
  return (
    <ol className={css.places} aria-label={label}>
      {Array.from({ length: count }, (_, i) => {
        const row = rows.find(item => item.position === i + 1);
        return (
          <li key={i} className={cx(css.placeRow, i + 1 === latest && css.placeNow)}>
            <b className={css.placeNo}>{row ? row.rank : i + 1}</b>
            {row && <><Badge group={row.number} size="s" /><span className={css.placeName}>{row.name}</span>{row.note && <span className={css.placePoints}>{row.note}</span>}</>}
          </li>
        );
      })}
    </ol>
  );
}
