"use client";

import type { RecapTv as RecapTvView } from "@/lib/main-wam/rekap";
import { Badge, TvFrame } from "./TvFrame";
import css from "./tv.module.css";

/** How a game ended, once the panitia tells it: what everyone did together and one photo per kelompok. No points, no ranking. */
export function RecapTv({ view, stale }: { view: RecapTvView; stale?: boolean }) {
  return (
    <TvFrame game={view.title} stale={stale} tag={{ text: "Selesai" }} band={{ lead: "Terima kasih", text: "Rekap kelompokmu sudah ada di aplikasi WAM." }}>
      <div className={css.board}>
        <h1 className={css.titleM}>{view.headline}</h1>
        <ul className={css.recap} aria-label="Semua kelompok">
          {view.teams.map(team => (
            <li key={team.number} className={css.recapTeam}>
              {team.photo
                // A private photo behind a short-lived storage address: a plain <img>.
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={team.photo.url} alt={`Foto kelompok ${team.name}`} decoding="async" />
                : <span className={css.recapFace}><Badge group={team.number} size="xl" /></span>}
              <p>{team.photo && <Badge group={team.number} size="s" />}<b>{team.name}</b></p>
            </li>
          ))}
        </ul>
      </div>
    </TvFrame>
  );
}
