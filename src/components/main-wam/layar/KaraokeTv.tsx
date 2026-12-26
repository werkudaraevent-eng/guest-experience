"use client";

import { cx } from "@/components/main-wam/ui";
import { layarTurn, nextTurn, type KaraokeLayar } from "@/lib/main-wam/layar";
import { Badge, Count, TvFrame } from "./TvFrame";
import css from "./tv.module.css";

const HOW = { lead: "Cara menilai", text: "Buka Agenda di aplikasi WAM, tekan Buka game, lalu nilai kelompok yang sedang tampil.", end: "Nilai tidak ditayangkan" };

/** Layar TV Karaoke Battle: follows "Tampilkan di layar" of the panitia (tim, jadwal, tampil, vote, selesai, jeda). One kelompok at a time; votes are counted, never shown. */
export function KaraokeTv({ view, stale }: { view: KaraokeLayar; stale?: boolean }) {
  const turn = layarTurn(view);
  const next = nextTurn(view);
  const nextText = next ? `Berikutnya pukul ${next.time}: ${next.team.name}.` : "Semua kelompok sudah tampil. Terima kasih.";
  const sub = turn && view.mode !== "tim" && view.mode !== "jadwal" ? `Penampilan ${turn.order} dari ${view.turns.length}` : undefined;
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
    return frame({ text: "Penilaian dibuka", live: true }, HOW, (
      <div className={css.main}>
        {plate("Nilai sekarang", `Tampil pukul ${turn.time}`)}
        <aside className={css.panel}>
          <Count label="Penonton sudah menilai" value={view.counts.audience} of={`dari ${view.counts.audienceTotal} orang`} total={view.counts.audienceTotal} left="sudah menilai" right={`${Math.max(0, view.counts.audienceTotal - view.counts.audience)} belum`} live />
          <hr className={css.rule} />
          <p className={css.panelLabel}>Yang dinilai, {view.criteria.length > 1 ? "masing-masing " : ""}0 sampai 100</p>
          <ul className={css.riding}>{view.criteria.map(name => <li key={name}><b>{name}</b></li>)}</ul>
          {view.counts.bodTotal > 0 && <p className={css.bod}><b>Juri BOD</b><span>{view.counts.bod} dari {view.counts.bodTotal} sudah menilai</span></p>}
        </aside>
      </div>
    ));
  }
  if (view.mode === "jadwal") {
    return frame({ text: "Jadwal" }, HOW, (
      <div className={css.board}>
        <h1 className={css.titleM}>Urutan tampil</h1>
        <ul className={css.schedule}>
          {view.turns.map(item => (
            <li key={item.id} className={cx(item.status === "selesai" && css.scheduleDone, item.status === "berlangsung" && css.scheduleNow)}>
              <b>{item.time}</b>
              <span className={css.scheduleTeam}><Badge group={item.team.number} size="s" />{item.team.name}</span>
              <span>{item.status === "selesai" ? "Selesai" : item.status === "berlangsung" ? "Sedang tampil" : "Menunggu"}</span>
            </li>
          ))}
        </ul>
      </div>
    ));
  }
  if (view.mode === "tampil" && turn) {
    return frame({ text: "Giliran tampil", live: true }, HOW, (
      <div className={cx(css.main, css.mainWide)}>{plate("Di panggung", next ? `Setelah ini ${next.team.name}` : "Penampilan terakhir malam ini")}</div>
    ));
  }
  if (view.mode === "selesai" && turn) {
    return frame({ text: "Sudah tampil" }, { lead: "Terima kasih", text: nextText }, (
      <div className={css.center}>
        <h1 className={css.title}>{turn.team.name}, terima kasih</h1>
        <p className={css.desc}>Nilai penonton dan juri BOD sudah tersimpan.</p>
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
