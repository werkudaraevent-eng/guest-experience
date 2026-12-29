"use client";

import type { CSSProperties } from "react";
import { cx } from "@/components/main-wam/ui";
import { wibClock, type VoteLayar } from "@/lib/main-wam/layar";
import { Badge, Clock, Count, TeamBars, TimeLeft, TvFrame } from "./TvFrame";
import css from "./tv.module.css";

/*
 * Layar TV Vote. Tahap: siap (belum dibuka), buka (suara masuk, hitung mundur), tutup (suara akhir) dan hasil (Juara 3, 2,
 * lalu 1 muncul bergantian), yang baru tampil setelah panitia menekan "Tampilkan juara di layar". Aturan Vote tetap: tidak ada
 * nilai atau urutan sementara di layar, hanya jumlah pemilih, partisipasi per tim, dan tiga juara tanpa angka.
 */

const noun = (view: VoteLayar) => (view.options.length > 0 && view.options.every(option => option.group) ? "tim" : "pilihan");

/** The jury when only a jury judges; null while the participants vote. */
const jury = ({ judges }: VoteLayar) => (judges === "bod" ? "Juri BOD" : judges === "juri" ? "Juri COE dan BOD" : null);
const lower = (text: string) => text[0].toLowerCase() + text.slice(1);

function Options({ view }: { view: VoteLayar }) {
  return (
    <section className={css.list} aria-label="Yang dinilai">
      <p className={css.listLabel}><span>Yang dinilai</span><span>{view.options.length} {noun(view)}</span></p>
      <ul className={cx(css.options, view.stage === "tutup" && css.optionsDim, view.options.length > 9 && css.optionsMany)}>
        {view.options.map((option, i) => (
          <li key={option.id} className={css.option}>
            <Badge group={option.group} fallback={i + 1} />
            <span className={css.optName}>{option.name}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const Criteria = ({ list }: { list: VoteLayar["criteria"] }) => (
  <>
    <p className={css.panelLabel}>Yang dinilai, masing-masing 1 sampai 5</p>
    <ul className={css.riding}>{list.map(({ label, weight }) => <li key={label}><b>{label}</b><span>{weight}%</span></li>)}</ul>
  </>
);

/** Judged in turns: the option being judged, large, as on the Karaoke screen. */
function Turn({ view }: { view: VoteLayar }) {
  const index = view.options.findIndex(option => option.id === view.activeId);
  const option = view.options[index];
  if (!option) return null;
  return (
    <div className={css.stagePlate}>
      <p className={css.plateLabel}>Nilai sekarang</p>
      <div className={css.plateWho}>
        <Badge group={option.group} fallback={index + 1} size="xl" />
        <h1 className={cx(css.plateName, option.name.length > 9 && css.plateNameLong)}>{option.name}</h1>
      </div>
      <p className={css.plateSub}>{view.title}</p>
    </div>
  );
}

function Panel({ view }: { view: VoteLayar }) {
  const open = view.stage === "buka";
  const waiting = view.turns && open && !view.activeId;
  if (waiting) {
    return (
      <aside className={css.panel}>
        <div className={css.counting}>
          <p className={css.countH}>Dinilai bergiliran</p>
          <p className={css.countP}>Penilaian dibuka panitia sesudah penampilan selesai.</p>
        </div>
        {view.criteria.length > 0 && <><hr className={css.rule} /><Criteria list={view.criteria} /></>}
      </aside>
    );
  }
  if (jury(view)) {
    return (
      <aside className={css.panel}>
        <Count label={open ? `${jury(view)} sudah menilai` : `Penilaian ${lower(jury(view)!)}`} value={view.bod.done} of={`dari ${view.bod.total} juri`} total={view.bod.total} left="sudah menilai" right={open ? `${Math.max(0, view.bod.total - view.bod.done)} belum` : undefined} live={open} />
        {view.criteria.length > 0 && <><hr className={css.rule} /><Criteria list={view.criteria} /></>}
      </aside>
    );
  }
  return (
    <aside className={css.panel}>
      <Count label={open ? "Suara masuk" : "Suara akhir"} value={view.voters} of={`dari ${view.total} pemilih`} total={view.total} left="sudah memilih" right={open ? `${Math.max(0, view.total - view.voters)} belum` : undefined} live={open} />
      <hr className={css.rule} />
      {open && view.turns && view.criteria.length > 0 ? <Criteria list={view.criteria} /> : open ? <TeamBars label="Sudah memilih per tim" teams={view.teams} /> : (
        <div className={css.counting}>
          <p className={css.countH}>Vote ditutup</p>
          <p className={css.countP}>Tiga juara tampil di layar ini saat diumumkan pembawa acara.</p>
        </div>
      )}
      {view.bod.total > 0 && <p className={css.bod}><b>Juri BOD</b><span>{view.bod.done} dari {view.bod.total} sudah menilai</span></p>}
    </aside>
  );
}

function Result({ view }: { view: VoteLayar }) {
  const [first, second, third] = view.winners.map(id => view.options.findIndex(option => option.id === id)).filter(i => i >= 0);
  const runner = (index: number | undefined, place: number, delay: number) => index === undefined ? null : (
    <article className={cx(css.runner, css.reveal)} style={{ "--vt-delay": `${delay}ms` } as CSSProperties}>
      <span className={cx(css.place, css.placeQuiet)}>Juara {place}</span>
      <div className={css.runnerBody}>
        <Badge group={view.options[index].group} fallback={index + 1} size="l" />
        <p className={css.runnerName}>{view.options[index].name}</p>
      </div>
    </article>
  );
  return (
    <>
      <div className={css.resultHead}>
        <h1 className={css.resultTitle}>{view.title}</h1>
        <p className={css.resultSub}>Hasil vote</p>
      </div>
      <div className={cx(css.result, second === undefined && css.resultOne)}>
        {first !== undefined && (
          <article className={cx(css.winner, css.reveal)} style={{ "--vt-delay": "1500ms" } as CSSProperties}>
            <div className={css.winTop}>
              <span className={css.place}>Juara 1</span>
              <Badge group={view.options[first].group} fallback={first + 1} size="xl" />
            </div>
            <p className={css.winName}>{view.options[first].name}</p>
          </article>
        )}
        {second !== undefined && <div className={css.runners}>{runner(second, 2, 800)}{runner(third, 3, 200)}</div>}
      </div>
    </>
  );
}

export function VoteTv({ view, left, stale }: { view: VoteLayar; left: number | null; stale?: boolean }) {
  const { stage } = view;
  const kind = noun(view);
  const sub = view.session.total > 1 ? `Sesi ${view.session.index} dari ${view.session.total}` : undefined;
  if (stage === "kosong") {
    return (
      <TvFrame game="Vote" tag={{ text: "Belum mulai" }} stale={stale} band={{ lead: "Cara memilih", text: "Buka Beranda di aplikasi WAM, tekan kartu Vote saat vote dibuka." }}>
        <div className={css.center}><h1 className={css.title}>Vote segera hadir</h1></div>
      </TvFrame>
    );
  }
  const how = jury(view) ? `Penilaian ini dilakukan ${lower(jury(view)!)} lewat aplikasi WAM.`
    : `Buka Beranda di aplikasi WAM, tekan kartu Vote. ${view.turns ? `Nilai ${kind} yang sedang dibuka, 1 sampai 5.` : `Beri nilai 1 sampai 5 untuk setiap ${kind}.`}`;
  const band = stage === "hasil"
    ? { lead: "Selamat", text: `Tiga juara ${view.title}, dari nilai ${jury(view) ? lower(jury(view)!) : `peserta${view.bod.total ? " dan juri BOD" : ""}`}.`, end: "Angka nilai tidak ditayangkan" }
    : stage === "tutup"
      ? { lead: "Terima kasih", text: jury(view) ? `${jury(view)} sudah menilai ${view.title}.` : `${view.voters} orang sudah memilih untuk ${view.title}.`, end: "Hasil menunggu diumumkan" }
      : { lead: "Cara memilih", text: how, end: stage === "siap" ? "Vote dibuka panitia" : "Hasil diumumkan panitia" };
  const clock = stage === "buka" ? <TimeLeft seconds={left} />
    : stage === "tutup" && view.closesAt ? <Clock label="Ditutup pukul" value={wibClock(view.closesAt)} />
      : null;
  const tag = stage === "buka" ? { text: "Langsung", live: true } : { text: stage === "siap" ? "Segera dibuka" : stage === "tutup" ? "Ditutup" : "Hasil" };
  return (
    <TvFrame game="Vote" sub={sub} clock={clock} tag={tag} band={band} stale={stale}>
      {stage === "hasil" ? <Result view={view} /> : (
        <div className={cx(css.main, stage === "siap" && css.mainWide)}>
          {stage === "buka" && view.activeId ? <Turn view={view} /> : <div className={css.left}>
            <h1 className={cx(css.title, view.title.length > 24 && css.titleLong)}>{view.title}</h1>
            {view.description && <p className={css.desc}>{view.description}</p>}
            <Options view={view} />
          </div>}
          {stage !== "siap" && <Panel view={view} />}
        </div>
      )}
    </TvFrame>
  );
}
