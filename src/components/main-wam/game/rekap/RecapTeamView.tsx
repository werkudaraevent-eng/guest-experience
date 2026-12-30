"use client";

import { useState } from "react";
import { Button, cx, GroupBadge } from "@/components/main-wam/ui";
import { clock } from "@/lib/main-wam/panitia/format";
import type { RecapFact, RecapTeam } from "@/lib/main-wam/rekap";
import css from "./rekap.module.css";

export function RecapFacts({ facts }: { facts: readonly (RecapFact & { wait?: boolean })[] }) {
  return facts.length ? <dl className={css.pairs}>{facts.map(fact => <div key={fact.label}><dt>{fact.label}</dt><dd className={cx(fact.wait && css.wait)}>{fact.value}</dd></div>)}</dl> : null;
}

/** One kelompok's recap: what it did, its numbers and its photos. A photo opens whole in the same place, with the next one a tap away. */
export function RecapTeamView({ team }: { team: RecapTeam }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const shots = team.tiles.filter(tile => tile.photo);
  const at = shots.findIndex(tile => tile.id === openId), open = shots[at];
  if (open) return (
    <div className={css.viewer}>
      {/* A private photo behind a short-lived storage address: a plain <img>. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={css.whole} src={open.photo!} alt={`Foto ${team.name} untuk ${open.title}`} />
      <div className={css.headText}>
        <h3 className={css.big}>{open.title}</h3>
        <p className={css.name}>{open.state === "dicek" ? "Menunggu dicek" : "Sudah disetujui"}, foto {at + 1} dari {shots.length}</p>
      </div>
      <div className={css.nav}>
        <Button variant="secondary" onClick={() => setOpenId(null)}>Semua foto</Button>
        {shots.length > 1 && <Button onClick={() => setOpenId(shots[(at + 1) % shots.length].id)}>Foto berikutnya</Button>}
      </div>
    </div>
  );
  return (
    <div className={css.team}>
      <div className={css.head}>
        <GroupBadge number={team.number} size="l" />
        <div className={css.headText}><h3 className={css.big}>{team.headline}</h3><p className={css.name}>Kelompok {team.number} {team.name}{team.finishedAt && `, selesai jam ${clock(team.finishedAt)}`}</p></div>
      </div>
      <RecapFacts facts={team.facts} />
      {team.tiles.length > 0 && <ul className={css.grid} aria-label={`Foto kelompok ${team.name}`}>
        {team.tiles.map(tile => <li key={tile.id} className={css.tile}>
          {tile.photo
            ? <button type="button" className={css.shot} onClick={() => setOpenId(tile.id)} aria-label={`Buka foto ${tile.title}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={tile.photo} alt="" loading="lazy" decoding="async" />
              {tile.state === "dicek" && <span className={css.tag}>Menunggu dicek</span>}
            </button>
            : <span className={cx(css.shot, css.none)}>{tile.state === "kosong" ? "Belum sempat" : "Foto tidak bisa dibuka"}</span>}
          <span className={css.tileName}>{tile.title}</span>
        </li>)}
      </ul>}
    </div>
  );
}
