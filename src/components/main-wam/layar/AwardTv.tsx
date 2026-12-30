"use client";

import { cx } from "@/components/main-wam/ui";
import { placeLabel, type AwardRow, type AwardScreenScene } from "@/lib/main-wam/award-night";
import type { AwardLayar } from "@/lib/main-wam/layar";
import { Places } from "./Places";
import { Badge, TvFrame } from "./TvFrame";
import css from "./tv.module.css";

/*
 * Layar TV Award Night: one scene at a time, picked in Admin → Moderasi & Acara. Between scenes only the evening's name:
 * the screen never says that, or when, the ranking will be shown (owner, 26 Dec 2026).
 */

type Row = Omit<AwardRow, "id">;
const points = (total: number) => total.toLocaleString("id-ID");
const EVENING = { lead: "Awarding Night", text: "Malam apresiasi untuk semua tim." };
const SCORES = { lead: "Klasemen WAM 2026", text: "Poin dari game, misi, Momen, dan jejak karbon." };
const Name = ({ name }: { name: string }) => <h1 className={cx(css.plateName, name.length > 9 && css.plateNameLong)}>{name}</h1>;

function Reveal({ scene }: { scene: Extract<AwardScreenScene, { kind: "peringkat" }> }) {
  const [now] = scene.rows;
  if (!now) return null;
  return (
    <div className={css.main}>
      <div key={now.position} className={cx(css.stagePlate, css.reveal)} aria-live="polite">
        <p className={cx(css.plateLabel, css.plateRank)}>{placeLabel(now.rank)}</p>
        <div className={css.plateWho}><Badge group={now.number} size="xl" /><Name name={now.name} /></div>
        <p className={css.plateSub}>{points(now.total)} poin</p>
      </div>
      <aside className={css.panel}><Places rows={scene.rows.map(row => ({ ...row, note: points(row.total) }))} count={scene.count} latest={now.position} label="Klasemen" /></aside>
    </div>
  );
}

function Final({ rows }: { rows: Row[] }) {
  return (
    <div className={css.board}>
      <h1 className={css.titleM}>Klasemen akhir</h1>
      <ol className={css.schedule}>
        {rows.map(row => (
          <li key={row.position} className={cx(row.rank === 1 && css.scheduleNow)}>
            <b>{row.rank}</b>
            <span className={css.scheduleTeam}><Badge group={row.number} size="s" />{row.name}</span>
            <span className={css.finalPoints}>{points(row.total)} poin</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function AwardTv({ view, stale }: { view: AwardLayar; stale?: boolean }) {
  const { scene } = view;
  switch (scene.kind) {
    case "karaoke":
      return (
        <TvFrame game="Awarding Night" sub="Werkudara Got Talent: Karaoke Night" band={{ lead: "Karaoke Night", text: "Tiga kelompok dengan nilai tertinggi tampil lagi malam ini." }} stale={stale}>
          <div className={css.board}>
            <h1 className={css.title}>Top {scene.teams.length} tampil lagi</h1>
            <ul className={css.encore}>
              {scene.teams.map(team => <li key={team.number} className={cx(css.option, css.encoreTeam)}><Badge group={team.number} size="xl" /><span className={css.optNameL}>{team.name}</span></li>)}
            </ul>
          </div>
        </TvFrame>
      );
    case "tampil":
      return (
        <TvFrame game="Awarding Night" sub="Werkudara Got Talent: Karaoke Night" tag={{ text: "Giliran tampil", live: true }} band={{ lead: "Karaoke Night", text: `${scene.team.name} tampil lagi. Beri semangat dari mejamu.` }} stale={stale}>
          <div key={scene.team.number} className={cx(css.main, css.mainWide, css.reveal)}>
            <div className={css.stagePlate}>
              <p className={css.plateLabel}>Di panggung</p>
              <div className={css.plateWho}><Badge group={scene.team.number} size="xl" /><Name name={scene.team.name} /></div>
              <p className={css.plateSub}>Top 3 Karaoke Night</p>
            </div>
          </div>
        </TvFrame>
      );
    case "peringkat":
      return <TvFrame game="Awarding Night" sub="Klasemen kelompok" band={SCORES} stale={stale}><Reveal scene={scene} /></TvFrame>;
    case "final":
      return <TvFrame game="Awarding Night" sub="Klasemen kelompok" band={SCORES} stale={stale}><Final rows={scene.rows} /></TvFrame>;
    default:
      return <TvFrame game="Werkudara Annual Meeting" band={EVENING} stale={stale}><div className={css.center}><h1 className={css.title}>Wastra Couture Awarding Night</h1></div></TvFrame>;
  }
}
