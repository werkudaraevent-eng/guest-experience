import { Crown, Trophy } from "lucide-react";
import { initialsOf, podiumOf, pointsLabel, rankPassSeconds, rankScrolls, type TvRank, type TvRankRow } from "@/lib/pra-wam/tv-rank";
import css from "./tv.module.css";

/**
 * The ranking of WAM as a slide (2 Dec 2026): the podium of the first three on the left, three
 * fifths of the screen, and everyone on the right as a list that scrolls by itself, slowly. On a TV
 * standing up the podium is on top and the list under it. The podium comes in once, calmly: the
 * bases rise in turn from the third to the first and the crown floats a few pixels; nothing else moves
 * but the list. A row shows the nama panggilan, the department's short form and the points.
 */
export function RankSlide({ rank }: { rank: TvRank }) {
  const podium = podiumOf(rank.rows);
  const scrolls = rankScrolls(rank.rows);
  return <section className={`${css.slide} ${css.rank}`} aria-label={rank.title}>
    <div className={css.rankStage}>
      <header className={css.rankHead}>
        <p className={css.rankKicker}><Trophy aria-hidden="true" />{rank.kicker}</p>
        <h1 className={css.rankTitle}>{rank.title}</h1>
        <p className={css.rankMeta}>{rank.rows.length} peserta</p>
      </header>
      {podium.length === 0 ? <p className={css.rankEmpty}>Belum ada yang punya poin.</p>
        : <ol className={css.podium} aria-label="Tiga teratas" data-count={podium.length}>
          {podium.map(place => <li key={`${place.slot}-${place.row.rank}-${place.row.name}`} className={css.pod} data-medal={place.medal} data-slot={place.slot}>
            <span className={css.podAvatar}>
              {place.slot === "tengah" && place.row.rank === 1 && <Crown className={css.podCrown} aria-hidden="true" />}
              <span aria-hidden="true">{initialsOf(place.row.name)}</span>
            </span>
            <span className="sr-only">Peringkat {place.row.rank}: </span>
            <b className={css.podName}>{place.row.name}</b>
            {place.row.department && <small className={css.podDept}>{place.row.department}</small>}
            <span className={css.podPoints}>{pointsLabel(place.row.points)}<small> poin</small></span>
            {place.lead != null && <span className={css.podLead}>Unggul {pointsLabel(place.lead)}</span>}
            <span className={css.podBase} aria-hidden="true">{place.row.rank}</span>
          </li>)}
        </ol>}
    </div>

    <aside className={css.rankPanel} aria-label="Semua peringkat">
      <h2 className={css.rankPanelTitle}>Semua peringkat</h2>
      <div className={css.rankView} data-scroll={scrolls || undefined}>
        <div className={css.rankTrack} style={scrolls ? { animationDuration: `${rankPassSeconds(rank.rows.length)}s` } : undefined}>
          <RankList rows={rank.rows} />
          {/* The list twice, so its end meets its start and nothing jumps; the copy is for the eyes only. */}
          {scrolls && <RankList rows={rank.rows} copy />}
        </div>
      </div>
    </aside>
  </section>;
}

function RankList({ rows, copy = false }: { rows: readonly TvRankRow[]; copy?: boolean }) {
  return <ol className={css.rankList} aria-hidden={copy || undefined} start={1}>
    {rows.map((row, index) => <li key={index} className={css.rankRow} data-top={row.rank <= 3 ? row.rank : undefined}>
      <span className={css.rankNo}>{row.rank}</span>
      <span className={css.rankWho}><b>{row.name}</b>{row.department && <small>{row.department}</small>}</span>
      <span className={css.rankPts}>{pointsLabel(row.points)}</span>
    </li>)}
  </ol>;
}
