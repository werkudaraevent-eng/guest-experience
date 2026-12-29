"use client";

import type { CSSProperties } from "react";
import { cx } from "@/components/main-wam/ui";
import { placeLabel } from "@/lib/main-wam/award-night";
import { isWholePodium, percentText, type Podium } from "@/lib/main-wam/karaoke";
import { Places } from "./Places";
import { Badge } from "./TvFrame";
import css from "./tv.module.css";

const LABEL = "Peringkat Karaoke Night";

/** The three on their steps, the winner highest in the middle, and the others beside them. The same result stands at the same height. */
function Whole({ rows }: { rows: Podium["rows"] }) {
  const steps = rows.filter(row => row.position <= 3), others = rows.filter(row => row.position > 3);
  return (
    <div className={cx(css.podiumBoard, !others.length && css.mainWide)}>
      <ol className={css.podium} aria-label="Podium">
        {steps.map(row => (
          <li key={row.position} className={cx(css.podiumStep, css.reveal)} data-place={row.position} style={{ "--vt-delay": `${(3 - row.position) * 250}ms` } as CSSProperties}>
            <Badge group={row.number} size="xl" />
            <span className={cx(css.podiumName, row.name.length > 9 && css.podiumNameLong)}>{row.name}</span>
            <span className={css.podiumBlock} data-rank={Math.min(row.rank, 3)}>{placeLabel(row.rank)}{row.percent !== null && <b className={css.podiumPercent}>{percentText(row.percent)}</b>}</span>
          </li>
        ))}
      </ol>
      {others.length > 0 && (
        <ol className={cx(css.panel, css.podiumOthers)} start={4} aria-label="Peringkat berikutnya">
          {others.map(row => <li key={row.position} className={css.placeRow}><b className={css.placeNo}>{row.rank}</b><Badge group={row.number} size="s" /><span className={css.placeName}>{row.name}</span><span className={css.placePoints}>{percentText(row.percent)}</span></li>)}
        </ol>
      )}
    </div>
  );
}

/** The ranking of Karaoke Night, told place by place from the last to the winner, then the whole podium, each with the result of all its votes in percent (owner, 29 Dec 2026). */
export function PodiumBody({ podium }: { podium: Podium }) {
  if (isWholePodium(podium)) return <Whole rows={podium.rows} />;
  const [now] = podium.rows;
  return (
    <div className={css.main}>
      {now ? (
        <div key={now.position} className={cx(css.stagePlate, css.reveal)} aria-live="polite">
          <p className={cx(css.plateLabel, css.plateRank)}>{placeLabel(now.rank)}</p>
          <div className={css.plateWho}><Badge group={now.number} size="xl" /><h1 className={cx(css.plateName, now.name.length > 9 && css.plateNameLong)}>{now.name}</h1></div>
          {now.percent !== null ? <p className={cx(css.plateSub, css.plateScore)}>Nilai akhir <b>{percentText(now.percent)}</b></p> : <p className={css.plateSub}>Beri tepuk tangan</p>}
        </div>
      ) : <div className={css.center}><h1 className={css.title}>Siapa juaranya?</h1></div>}
      <aside className={css.panel}><Places rows={podium.rows.map(row => ({ ...row, note: percentText(row.percent) }))} count={podium.count} latest={now?.position} label={LABEL} /></aside>
    </div>
  );
}
