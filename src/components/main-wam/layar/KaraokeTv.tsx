"use client";

import { useState, type CSSProperties } from "react";
import { cx } from "@/components/main-wam/ui";
import { isScoredRound, justShuffled, placeText } from "@/lib/main-wam/karaoke";
import { layarTurn, listedTurns, nextTurn, type KaraokeLayar } from "@/lib/main-wam/layar";
import { Badge, TvFrame } from "./TvFrame";
import { VoterFaces } from "./VoterFaces";
import css from "./tv.module.css";

const HOW = { lead: "Cara menilai", text: "Buka Agenda di aplikasi WAM, tekan Buka game, lalu nilai kelompok yang sedang tampil.", end: "Nilai tidak ditayangkan" };
const FREE = { lead: "Putaran kedua", text: "Bernyanyi untuk seru-seruan, tanpa penilaian." };

/** About 15 a row for a room of 60, so the grid keeps its shape for a smaller or larger one. */
function gridOf(people: number): CSSProperties {
  const columns = Math.max(1, Math.ceil(Math.sqrt(people * 3.75)));
  return { "--cols": columns, "--rows": Math.max(1, Math.ceil(people / columns)) } as CSSProperties;
}

/** How many names pass before the first place stops; every next place turns a little longer. */
const REEL = { first: 14, more: 5, start: 2_200, step: 850 };

/** The order of the evening. Right after a shuffle each place turns like a reel and stops one by one, from the first to the last. */
function Schedule({ view }: { view: KaraokeLayar }) {
  const [spin] = useState(() => justShuffled(view.shuffledAt, Date.parse(view.now)));
  const team = ({ number, name }: { number: number | null; name: string }) => <><Badge group={number} size="s" />{name}</>;
  return (
    <ul className={css.schedule}>
      {listedTurns(view).map((item, i) => {
        const passing = spin && view.teams.length ? Array.from({ length: REEL.first + i * REEL.more }, (_, n) => view.teams[(n + i) % view.teams.length]) : [];
        return (
          <li key={item.id} className={cx(item.status === "selesai" && css.scheduleDone, item.status === "berlangsung" && css.scheduleNow)}>
            <b>{item.time}</b>
            {passing.length ? (
              <span className={css.reel}>
                <span className={css.reelStrip} style={{ "--passing": passing.length, "--turning": `${REEL.start + i * REEL.step}ms` } as CSSProperties}>
                  {passing.map((name, n) => <span key={n} className={css.reelTeam} aria-hidden="true">{team(name)}</span>)}
                  <span className={css.reelTeam}>{team(item.team)}</span>
                </span>
              </span>
            ) : <span className={css.scheduleTeam}>{team(item.team)}</span>}
            <span>{item.status === "selesai" ? "Selesai" : item.status === "berlangsung" ? "Sedang tampil" : ""}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Layar TV Karaoke Battle: follows "Tampilkan di layar" of the panitia (tim, jadwal, tampil, vote, selesai, jeda). One kelompok at a time; votes light a dot, their scores are never shown. */
export function KaraokeTv({ view, stale }: { view: KaraokeLayar; stale?: boolean }) {
  const turn = layarTurn(view);
  const next = nextTurn(view);
  const nextText = next ? `Berikutnya pukul ${next.time}: ${next.team.name}.` : "Semua kelompok sudah tampil. Terima kasih.";
  const sub = turn && view.mode !== "tim" && view.mode !== "jadwal" ? placeText(view.turns, turn.id) : undefined;
  const listed = listedTurns(view)[0]?.round ?? 1;
  const scored = isScoredRound(turn?.round ?? 1, view.secondScored);
  const how = (round: number) => (isScoredRound(round, view.secondScored) ? HOW : FREE);
  const frame = (tag: { text: string; live?: boolean }, band: { lead: string; text: string; end?: string }, body: React.ReactNode) => (
    <TvFrame game="Karaoke Battle" sub={sub} tag={tag} band={band} stale={stale}>{body}</TvFrame>
  );
  const plate = (label: string, foot: string) => turn && (
    <div className={css.stagePlate}>
      <p className={css.plateLabel}>{label}</p>
      <div className={css.plateWho}>
        <Badge group={turn.team.number} size="xl" />
        <h1 className={cx(css.plateName, turn.team.name.length > 9 && css.plateNameLong)}>{turn.team.name}</h1>
      </div>
      <p className={css.plateSub}>{foot}</p>
    </div>
  );

  if (view.mode === "vote" && turn && view.voting) {
    const voted = view.voters.length, people = Math.max(view.total, voted);
    return frame({ text: "Penilaian dibuka", live: true }, { lead: "Beri nilaimu", text: "Buka game Karaoke di aplikasi WAM." }, (
      <div className={css.voting}>
        <div className={css.votingWho}>
          <Badge group={turn.team.number} size="xl" />
          <h1 className={cx(css.plateName, turn.team.name.length > 9 && css.plateNameLong)}>{turn.team.name}</h1>
        </div>
        <VoterFaces className={css.voters} style={gridOf(people)} voters={view.voters} total={people} />
        <p className={css.votingCount} aria-live="polite"><b>{voted}</b> dari {people} sudah menilai</p>
      </div>
    ));
  }
  if (view.mode === "jadwal") {
    return frame({ text: "Jadwal" }, how(listed), (
      <div className={css.board}>
        <h1 className={css.titleM}>Urutan tampil{listed > 1 ? " putaran kedua" : ""}</h1>
        <Schedule key={view.shuffledAt ?? "tetap"} view={view} />
      </div>
    ));
  }
  if (view.mode === "tampil" && turn) {
    return frame({ text: "Giliran tampil", live: true }, how(turn.round), (
      <div className={cx(css.main, css.mainWide)}>{plate("Di panggung", next ? `Setelah ini ${next.team.name}` : "Penampilan terakhir malam ini")}</div>
    ));
  }
  if (view.mode === "selesai" && turn) {
    return frame({ text: "Sudah tampil" }, { lead: "Terima kasih", text: nextText }, (
      <div className={css.center}>
        <h1 className={css.title}>{turn.team.name}, terima kasih</h1>
        <p className={css.desc}>{scored ? "Semua nilai sudah tersimpan." : `Tepuk tangan untuk ${turn.team.name}!`}</p>
      </div>
    ));
  }
  if (view.mode === "tim") {
    return frame({ text: "Urutan" }, HOW, (
      <div className={css.board}>
        <h1 className={css.title}>Siapa tampil dulu?</h1>
        <ul className={cx(css.options, css.optionsTall)}>
          {view.teams.map(team => <li key={team.number} className={css.option}><Badge group={team.number} size="l" /><span className={css.optNameL}>{team.name}</span></li>)}
        </ul>
      </div>
    ));
  }
  return frame({ text: "Jeda" }, { lead: "Sebentar lagi", text: next ? nextText : "Siapkan aplikasi WAM di HP untuk menilai." }, (
    <div className={css.center}>
      <h1 className={css.title}>Karaoke Battle</h1>
      <p className={css.desc}>Kita lanjut sebentar lagi.</p>
    </div>
  ));
}
