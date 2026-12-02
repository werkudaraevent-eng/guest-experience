import { useState } from "react";
import { Crown, Flag, Timer } from "lucide-react";
import { initialsOf, nameLength, podiumOf, pointsLabel, rankPassSeconds, rankScrolls, type TvRank, type TvRankRow } from "@/lib/pra-wam/tv-rank";
import tv from "./tv.module.css";
import css from "./tv-rank.module.css";

/**
 * The race of WLM as a slide (2 Dec 2026), in WLM's own look: ink, volt and gold, the condensed
 * scoreboard numbers. The podium of the first three stands on the left, three fifths of the screen,
 * under a gold light, with only a short head: the race and the days it has left. On the right,
 * last month's champion who defends the title, and under them everyone as a list that scrolls by itself, slowly.
 * On a TV standing up the podium is on top and the list under it. Each person has their profile
 * photo, or their initials. The podium comes in once, calmly: the bases rise in turn from the third
 * to the first and the crown floats a few pixels; nothing else moves but the list.
 */
export function RankSlide({ rank }: { rank: TvRank }) {
  const podium = podiumOf(rank.rows);
  const scrolls = rankScrolls(rank.rows);
  return <section className={`${tv.slide} ${css.rank}`} aria-label={rank.title}>
    <div className={css.stage}>
      <header className={css.rkHead}>
        <p className={css.rkTop}>
          <span className={css.wlm}>WLM</span>
          <span className={css.race}><Flag aria-hidden="true" />{rank.race}</span>
          {rank.left && <span className={css.rkChip}><Timer aria-hidden="true" />{rank.left}</span>}
        </p>
        <h1 className={css.rkTitle}>{rank.title}</h1>
      </header>

      {podium.length === 0 ? <p className={css.empty}>Belum ada yang mendapat poin bulan ini.</p>
        : <ol className={css.podium} aria-label="Tiga teratas" data-count={podium.length}>
          {podium.map(place => <li key={`${place.slot}-${place.row.rank}-${place.row.name}`} className={css.pod} data-medal={place.medal} data-slot={place.slot}>
            <span className={css.podRing}>
              {place.slot === "tengah" && place.row.rank === 1 && <Crown className={css.podCrown} aria-hidden="true" />}
              <Avatar name={place.row.name} photo={place.row.photo} className={css.podAvatar} />
            </span>
            <span className="sr-only">Peringkat {place.row.rank}: </span>
            <b className={css.podName} data-len={nameLength(place.row.name)}>{place.row.name}</b>
            {place.row.department && <small className={css.podDept}>{place.row.department}</small>}
            <span className={css.podPoints}>{pointsLabel(place.row.points)}<small> poin</small></span>
            {place.lead != null && <span className={css.podLead}>Unggul {pointsLabel(place.lead)}</span>}
            <span className={css.podBase} aria-hidden="true">{place.row.rank}</span>
          </li>)}
        </ol>}
    </div>

    <div className={css.rkSide}>
      {rank.champion && <aside className={css.champion} aria-label="Juara bertahan">
        <span className={css.championMark}><Crown aria-hidden="true" /></span>
        <Avatar name={rank.champion.name} photo={rank.champion.photo} className={css.championAvatar} />
        <span className={css.championText}>
          <small>Juara bertahan</small>
          <b data-len={nameLength(rank.champion.name)}>{rank.champion.name}</b>
          <span>{[rank.champion.department, `Juara ${rank.champion.month}`].filter(Boolean).join(" · ")}</span>
          <span className={css.championPts}>{pointsLabel(rank.champion.points)}<small> poin</small></span>
        </span>
      </aside>}

      <aside className={css.panel} aria-label="Semua peringkat">
        <h2 className={css.panelTitle}>Semua peringkat<span>{rank.rows.length} peserta</span></h2>
        <div className={css.view} data-scroll={scrolls || undefined}>
          <div className={css.rkTrack} style={scrolls ? { animationDuration: `${rankPassSeconds(rank.rows.length)}s` } : undefined}>
            <RankList rows={rank.rows} />
            {/* The list twice, so its end meets its start and nothing jumps; the copy is for the eyes only. */}
            {scrolls && <RankList rows={rank.rows} copy />}
          </div>
        </div>
      </aside>
    </div>
  </section>;
}

/** A person's photo, or their initials when there is none or it cannot be loaded. */
function Avatar({ name, photo, className }: { name: string; photo?: string | null; className: string }) {
  const [failed, setFailed] = useState(false);
  const shown = !!photo && !failed;
  return <span className={`${css.rkAvatar} ${className}`} data-photo={shown || undefined}>
    {shown
      // eslint-disable-next-line @next/next/no-img-element
      ? <img src={photo!} alt="" referrerPolicy="no-referrer" decoding="async" onError={() => setFailed(true)} />
      : <span aria-hidden="true">{initialsOf(name)}</span>}
  </span>;
}

function RankList({ rows, copy = false }: { rows: readonly TvRankRow[]; copy?: boolean }) {
  return <ol className={css.rkList} aria-hidden={copy || undefined}>
    {rows.map((row, index) => <li key={index} className={css.rkRow} data-top={row.rank <= 3 ? row.rank : undefined}>
      <span className={css.rkNo}>{row.rank}</span>
      <Avatar name={row.name} photo={row.photo} className={css.rowAvatar} />
      <span className={css.rkWho}><b data-len={nameLength(row.name)}>{row.name}</b>{row.department && <small>{row.department}</small>}</span>
      <span className={css.pts}>{pointsLabel(row.points)}</span>
    </li>)}
  </ol>;
}

/**
 * The race on a phone (someone scanned the QR code on a TV): the same board as a list that scrolls
 * with the page, in WLM's ink: the race and its days left, last month's champion, then everyone with
 * their photo. The podium is the first three rows, marked by their medals.
 */
export function PhoneRank({ rank }: { rank: TvRank }) {
  return <section className={css.phoneRank} aria-label={rank.title}>
    <p className={css.phoneRace}><span className={css.wlm}>WLM</span><span className={css.rkChip}><Timer aria-hidden="true" />{rank.left}</span></p>
    {rank.champion && <div className={css.phoneChampion} aria-label="Juara bertahan">
      <Crown aria-hidden="true" />
      <Avatar name={rank.champion.name} photo={rank.champion.photo} className={css.phoneAvatar} />
      <span><small>Juara bertahan · {rank.champion.month}</small><b>{rank.champion.name}</b><span>{[rank.champion.department, `${pointsLabel(rank.champion.points)} poin`].filter(Boolean).join(" · ")}</span></span>
    </div>}
    <ol className={css.phoneList} aria-label="Semua peringkat">
      {rank.rows.map((row, index) => <li key={index} className={css.phoneItem} data-top={row.rank <= 3 ? row.rank : undefined}>
        <span className={css.rkNo}>{row.rank}</span>
        <Avatar name={row.name} photo={row.photo} className={css.phoneAvatar} />
        <span className={css.rkWho}><b>{row.name}</b>{row.department && <small>{row.department}</small>}</span>
        <span className={css.phonePts}>{pointsLabel(row.points)}</span>
      </li>)}
    </ol>
  </section>;
}
