"use client";

import { cx } from "@/components/main-wam/ui";
import { layarBattle, nextBattle, type KaraokeLayar, type LayarBattle, type LayarSide } from "@/lib/main-wam/layar";
import { Badge, Count, teamStyle, TvFrame } from "./TvFrame";
import css from "./tv.module.css";

const HOW = { lead: "Cara menilai", text: "Buka Agenda di aplikasi WAM, tekan Buka game, lalu nilai kelompok yang sedang tampil.", end: "Nilai tidak ditayangkan" };

function Half({ side, dim }: { side: LayarSide; dim?: boolean }) {
  return (
    <div className={cx(css.half, dim && css.halfDim)} style={teamStyle(side.number)}>
      <Badge group={null} fallback={side.number ?? ""} size="l" />
      <p className={cx(css.halfName, side.name.length > 9 && css.halfNameLong)}>{side.name}</p>
    </div>
  );
}

const Versus = ({ battle }: { battle: LayarBattle }) => (
  <div className={css.versus}>
    <Half side={battle.a} />
    <span className={css.vs}>VS</span>
    <Half side={battle.b} />
  </div>
);

/** Layar TV Karaoke Battle: follows "Tampilkan di layar" of the panitia (tim, jadwal, vs, vote, selesai, jeda). Votes are counted, never shown. */
export function KaraokeTv({ view, stale }: { view: KaraokeLayar; stale?: boolean }) {
  const battle = layarBattle(view);
  const next = nextBattle(view);
  const nextText = next ? `Berikutnya pukul ${next.time}: ${next.a.name} melawan ${next.b.name}.` : "Semua battle sudah tampil. Terima kasih.";
  const sub = battle && view.mode !== "tim" && view.mode !== "jadwal" ? `Battle ${battle.order} dari ${view.battles.length}` : undefined;
  const frame = (tag: { text: string; live?: boolean }, band: { lead: string; text: string; end?: string }, body: React.ReactNode) => (
    <TvFrame game="Karaoke Battle" sub={sub} tag={tag} band={band} stale={stale}>{body}</TvFrame>
  );

  if (view.mode === "vote" && battle && view.voting) {
    const side = view.voting === "a" ? battle.a : battle.b;
    return frame({ text: "Vote dibuka", live: true }, HOW, (
      <div className={css.main}>
        <div className={css.stagePlate} style={teamStyle(side.number)}>
          <p className={css.plateLabel}>Nilai sekarang</p>
          <h1 className={cx(css.plateName, side.name.length > 9 && css.plateNameLong)}>{side.name}</h1>
          <p className={css.plateSub}>melawan {(view.voting === "a" ? battle.b : battle.a).name}</p>
        </div>
        <aside className={css.panel}>
          <Count label="Penonton sudah menilai" value={view.counts.audience} of={`dari ${view.counts.audienceTotal} orang`} total={view.counts.audienceTotal} left="sudah menilai" right={`${Math.max(0, view.counts.audienceTotal - view.counts.audience)} belum`} live />
          <hr className={css.rule} />
          <p className={css.panelLabel}>Yang dinilai, masing-masing 0 sampai 100</p>
          <ul className={css.riding}><li><b>Vokal dan harmoni</b></li><li><b>Aksi panggung</b></li><li><b>Kekompakan</b></li></ul>
          {view.counts.bodTotal > 0 && <p className={css.bod}><b>Juri BOD</b><span>{view.counts.bod} dari {view.counts.bodTotal} sudah menilai</span></p>}
        </aside>
      </div>
    ));
  }
  if (view.mode === "jadwal") {
    return frame({ text: "Jadwal" }, HOW, (
      <div className={css.board}>
        <h1 className={css.titleM}>Jadwal battle</h1>
        <ul className={css.schedule}>
          {view.battles.map(item => (
            <li key={item.id} className={cx(item.status === "selesai" && css.scheduleDone, item.status === "berlangsung" && css.scheduleNow)}>
              <b>{item.time}</b>
              <span className={css.schedulePair}><Badge group={item.a.number} size="s" />{item.a.name}<i>melawan</i><Badge group={item.b.number} size="s" />{item.b.name}</span>
              <span>{item.status === "selesai" ? "Selesai" : item.status === "berlangsung" ? "Sedang tampil" : "Menunggu"}</span>
            </li>
          ))}
        </ul>
      </div>
    ));
  }
  if (view.mode === "vs" && battle) return frame({ text: battle.status === "berlangsung" ? "Sedang tampil" : "Berikutnya" }, HOW, <Versus battle={battle} />);
  if (view.mode === "selesai" && battle) {
    return frame({ text: "Battle selesai" }, { lead: "Terima kasih", text: nextText }, (
      <div className={css.center}>
        <h1 className={css.title}>{battle.a.name} dan {battle.b.name}, terima kasih</h1>
        <p className={css.desc}>Nilai penonton dan juri BOD sudah tersimpan.</p>
      </div>
    ));
  }
  if (view.mode === "tim") {
    return frame({ text: "Pasangan" }, HOW, (
      <div className={css.board}>
        <h1 className={css.title}>Siapa melawan siapa?</h1>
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
