"use client";

import { useState, type CSSProperties } from "react";
import { cx } from "@/components/main-wam/ui";
import { SpinWheel, useWheel, wheelLine } from "@/components/main-wam/game/karaoke/SpinWheel";
import { isScoredRound, placeText } from "@/lib/main-wam/karaoke";
import { firstRoundOf, layarTurn, listedTurns, nextTurn, type KaraokeLayar } from "@/lib/main-wam/layar";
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

const Team = ({ number, name }: { number: number | null; name: string }) => <><Badge group={number} size="s" />{name}</>;

/** The order of the evening. */
function Schedule({ view }: { view: KaraokeLayar }) {
  return (
    <ul className={css.schedule}>
      {listedTurns(view).map(item => (
        <li key={item.id} className={cx(item.status === "selesai" && css.scheduleDone, item.status === "berlangsung" && css.scheduleNow)}>
          <b>{item.time}</b>
          <span className={css.scheduleTeam}><Team {...item.team} /></span>
          <span>{item.status === "selesai" ? "Selesai" : item.status === "berlangsung" ? "Sedang tampil" : ""}</span>
        </li>
      ))}
    </ul>
  );
}

/** Right after a shuffle: the wheel draws the places one by one, first on stage first, and the order fills up beside it. Then `after`. */
function Wheel({ view, stale, after }: { view: KaraokeLayar; stale?: boolean; after: React.ReactNode }) {
  const turns = firstRoundOf(view);
  const order = turns.map(turn => turn.team);
  const [shuffledAt] = useState(() => Date.parse(view.shuffledAt ?? view.now));
  const state = useWheel(Date.parse(view.now) - shuffledAt, order.length);
  if (state.phase === "selesai") return after;
  const { title, text } = wheelLine(state, order);
  return (
    <TvFrame game="Karaoke Battle" tag={{ text: "Mengacak urutan", live: true }} band={{ lead: "Urutan tampil", text: "Roda berputar untuk tiap giliran, mulai dari yang tampil pertama." }} stale={stale}>
      <div className={css.wheelBoard}>
        <div className={css.wheel}><SpinWheel order={order} state={state} seed={shuffledAt} /></div>
        <div className={css.wheelSide}>
          <div aria-live="polite">
            <p className={css.plateSub}>{text}</p>
            <h1 className={cx(css.wheelTitle, title.length > 12 && css.wheelTitleLong)}>{title}</h1>
          </div>
          <ol className={css.wheelList}>
            {turns.map((turn, i) => (
              <li key={turn.id} className={cx(css.wheelRow, i < state.told && css.wheelTold)}>
                <b>{turn.time}</b>
                {i < state.told && <span className={css.wheelTeam}><Team {...turn.team} /></span>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </TvFrame>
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
    const schedule = frame({ text: "Jadwal" }, how(listed), (
      <div className={css.board}>
        <h1 className={css.titleM}>Urutan tampil{listed > 1 ? " putaran kedua" : ""}</h1>
        <Schedule view={view} />
      </div>
    ));
    return view.shuffledAt ? <Wheel key={view.shuffledAt} view={view} stale={stale} after={schedule} /> : schedule;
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
