"use client";

import type { CSSProperties } from "react";
import { cx } from "@/components/main-wam/ui";
import { FAVORIT_NAME, favoritNames, percentText, type Favorit } from "@/lib/main-wam/karaoke";
import type { LayarVoter } from "@/lib/main-wam/layar";
import { Badge } from "./TvFrame";
import { VoterFaces } from "./VoterFaces";
import css from "./tv.module.css";

/** The vote for the favourite of the second round: a face for everyone who picked, never for whom; then the winner. */
export function FavoritBody({ favorit, voters, total, grid }: { favorit: Favorit; voters: LayarVoter[]; total: number; grid: (people: number) => CSSProperties }) {
  const { phase, winners } = favorit;
  if (phase === "buka") {
    const people = Math.max(total, voters.length);
    return (
      <div className={css.voting}>
        <h1 className={css.title}>Siapa favoritmu?</h1>
        <VoterFaces className={css.voters} style={grid(people)} voters={voters} total={people} verb="memilih" />
        <p className={css.votingCount} aria-live="polite"><b>{voters.length}</b> dari {people} sudah memilih</p>
      </div>
    );
  }
  if (phase === "tutup" || !winners.length) return <div className={css.center}><h1 className={css.title}>Siapa favoritnya?</h1><p className={css.desc}>Vote sudah ditutup. Sebentar lagi diumumkan.</p></div>;
  const [first] = winners, alone = winners.length === 1, name = favoritNames(winners);
  return (
    <div className={cx(css.main, css.mainWide)}>
      <div className={cx(css.stagePlate, css.reveal)} aria-live="polite">
        <p className={cx(css.plateLabel, css.plateRank)}>{FAVORIT_NAME}</p>
        <div className={css.plateWho}>
          <span className={css.favoritBadges}>{winners.map(team => <Badge key={team.id} group={team.number} size={alone ? "xl" : "l"} />)}</span>
          <h1 className={cx(css.plateName, name.length > 9 && css.plateNameLong)}>{name}</h1>
        </div>
        <p className={cx(css.plateSub, css.plateScore)}>Dipilih <b>{percentText(first.percent)}</b> suara{!alone && " masing-masing"}</p>
      </div>
    </div>
  );
}
