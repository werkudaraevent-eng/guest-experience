"use client";

import { useState, type CSSProperties } from "react";
import { cx } from "@/components/main-wam/ui";
import { SpinWheel, useWheel, wheelLine } from "@/components/main-wam/game/karaoke/SpinWheel";
import { FAVORIT_NAME, isScoredRound, isWholePodium, placeText } from "@/lib/main-wam/karaoke";
import { LAYAR_TITLES, layarTurn, listedTurns, nextOnStage, nextText, type KaraokeLayar } from "@/lib/main-wam/layar";
import { FavoritBody } from "./FavoritTv";
import { PodiumBody } from "./PodiumTv";
import { Badge, TvFrame } from "./TvFrame";
import { VoterFaces } from "./VoterFaces";
import css from "./tv.module.css";

const HOW = { lead: "Cara menilai", text: "Buka Agenda di aplikasi WAM, tekan Buka game, lalu nilai kelompok yang sedang tampil.", end: "Nilai tidak ditayangkan" };
const FREE = { lead: "Putaran kedua", text: "Untuk seru-seruan, tanpa nilai. Sesudah ini pilih Penampilan Favorit." };
const PICK = { lead: "Pilih satu", text: "Buka game Karaoke di aplikasi WAM, lalu pilih yang paling menghibur." };

/** About 15 a row for a room of 60, so the grid keeps its shape for a smaller or larger one. */
function gridOf(people: number): CSSProperties {
  const columns = Math.max(1, Math.ceil(Math.sqrt(people * 3.75)));
  return { "--cols": columns, "--rows": Math.max(1, Math.ceil(people / columns)) } as CSSProperties;
}

const Team = ({ number, name }: { number: number | null; name: string }) => <><Badge group={number} size="s" />{name}</>;

/** The order of the evening; only the numbers while the room does not know it. */
function Schedule({ view }: { view: KaraokeLayar }) {
  return (
    <ul className={css.schedule}>
      {listedTurns(view).map(item => (
        <li key={item.id} className={cx(item.status === "selesai" && css.scheduleDone, item.status === "berlangsung" && css.scheduleNow)}>
          <b>{item.place}</b>
          <span className={css.scheduleTeam}>{item.team && <Team {...item.team} />}</span>
          <span>{item.status === "selesai" ? "Selesai" : item.status === "berlangsung" ? "Sedang tampil" : ""}</span>
        </li>
      ))}
    </ul>
  );
}

/** The wheel tells the places one by one, first on stage first, and the order fills up beside it. Then `after`: the whole order. */
function Wheel({ view, stale, after }: { view: KaraokeLayar; stale?: boolean; after: React.ReactNode }) {
  const turns = view.turns.flatMap(turn => (turn.round === 1 && turn.team ? [{ ...turn, team: turn.team }] : []));
  const order = turns.map(turn => turn.team);
  const [shuffledAt] = useState(() => Date.parse(view.shuffledAt ?? view.now));
  const state = useWheel(Date.parse(view.now) - shuffledAt, order.length);
  if (state.phase === "selesai") return after;
  const { title, text } = wheelLine(state, order);
  return (
    <TvFrame game={LAYAR_TITLES.karaoke} tag={{ text: "Memutar roda", live: true }} band={{ lead: "Urutan tampil", text: "Roda berputar satu kali untuk tiap nomor, mulai dari yang tampil pertama." }} stale={stale}>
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
                <b>{i + 1}</b>
                {i < state.told && <span className={css.wheelTeam}><Team {...turn.team} /></span>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </TvFrame>
  );
}

/** Layar TV Karaoke Night: follows "Tampilkan di layar" of the panitia (tim, jadwal, tampil, vote, selesai, jeda), or the podium or the vote for the favourite while that is open. One kelompok at a time; votes show a face, their scores are never shown. */
export function KaraokeTv({ view, stale }: { view: KaraokeLayar; stale?: boolean }) {
  const active = layarTurn(view);
  const turn = active?.team ? { ...active, team: active.team } : null;
  const next = nextOnStage(view);
  if (view.podium) return (
    <TvFrame game={LAYAR_TITLES.karaoke} sub="Podium" band={isWholePodium(view.podium) ? { lead: "Selamat", text: "Terima kasih untuk semua kelompok yang sudah tampil." } : { lead: "Peringkat", text: `Dibuka satu per satu, dari peringkat ${view.podium.count} sampai juara 1.` }} stale={stale}>
      <PodiumBody podium={view.podium} />
    </TvFrame>
  );
  if (view.favorit?.onScreen) return (
    <TvFrame game={LAYAR_TITLES.karaoke} sub={FAVORIT_NAME} tag={view.favorit.phase === "buka" ? { text: "Vote dibuka", live: true } : undefined} stale={stale}
      band={view.favorit.phase === "buka" ? PICK : view.favorit.phase === "tutup" ? { lead: "Terima kasih", text: "Semua pilihan sudah tersimpan." } : { lead: "Selamat", text: "Paling menghibur dan paling diingat malam ini." }}>
      <FavoritBody favorit={view.favorit} voters={view.voters} total={view.total} grid={gridOf} />
    </TvFrame>
  );
  const sub = turn && view.mode !== "tim" && view.mode !== "jadwal" ? placeText(view.turns, turn.id) : undefined;
  const listed = listedTurns(view)[0]?.round ?? 1;
  const scored = isScoredRound(turn?.round ?? 1);
  const how = (round: number) => (isScoredRound(round) ? HOW : FREE);
  const frame = (tag: { text: string; live?: boolean }, band: { lead: string; text: string; end?: string }, body: React.ReactNode) => (
    <TvFrame game={LAYAR_TITLES.karaoke} sub={sub} tag={tag} band={band} stale={stale}>{body}</TvFrame>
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
    const { criteria } = view;
    const voted = view.voters.length, people = Math.max(view.total, voted);
    return frame({ text: "Penilaian dibuka", live: true }, { lead: "Beri nilaimu", text: "Buka game Karaoke di aplikasi WAM." }, (
      <div className={css.voting}>
        <div className={css.votingWho}>
          <Badge group={turn.team.number} size="xl" />
          <h1 className={cx(css.plateName, turn.team.name.length > 9 && css.plateNameLong)}>{turn.team.name}</h1>
          <ul className={cx(css.votingCriteria, criteria.length > 2 && css.votingCriteriaMany)} aria-label="Yang dinilai">{criteria.map(({ label, weight }) => <li key={label}><b>{weight}%</b>{label}</li>)}</ul>
        </div>
        <VoterFaces className={css.voters} style={gridOf(people)} voters={view.voters} total={people} />
        <p className={css.votingCount} aria-live="polite"><b>{voted}</b> dari {people} sudah menilai</p>
      </div>
    ));
  }
  if (view.mode === "jadwal") {
    const list = frame({ text: "Urutan" }, view.order === "tertutup" ? { lead: "Sebentar lagi", text: "Roda diputar untuk mengumumkan urutan tampil." } : how(listed), (
      <div className={css.board}>
        <h1 className={css.titleM}>Urutan tampil{listed > 1 ? " putaran kedua" : ""}</h1>
        {view.order === "tertutup" && <p className={css.plateSub}>Siapa tampil dulu? Sebentar lagi rodanya diputar.</p>}
        <Schedule view={view} />
      </div>
    ));
    return view.shuffledAt ? <Wheel key={view.shuffledAt} view={view} stale={stale} after={list} /> : list;
  }
  if (view.mode === "tampil" && turn) {
    return frame({ text: "Giliran tampil", live: true }, how(turn.round), (
      <div className={cx(css.main, css.mainWide)}>{plate("Di panggung", next?.team ? `Setelah ini ${next.team.name}` : "Penampilan terakhir malam ini")}</div>
    ));
  }
  if (view.mode === "selesai" && turn) {
    return frame({ text: "Sudah tampil" }, { lead: "Terima kasih", text: nextText(view) }, (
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
  return frame({ text: "Jeda" }, { lead: "Sebentar lagi", text: next ? nextText(view) : "Siapkan aplikasi WAM di HP untuk menilai." }, (
    <div className={css.center}>
      <h1 className={css.title}>{LAYAR_TITLES.karaoke}</h1>
      <p className={css.desc}>Kita lanjut sebentar lagi.</p>
    </div>
  ));
}
