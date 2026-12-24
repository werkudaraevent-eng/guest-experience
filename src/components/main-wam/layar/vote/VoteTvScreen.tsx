"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useReducedMotion } from "@/components/main-wam/kuis/live";
import { cx } from "@/components/main-wam/ui";
import css from "./vote-tv.module.css";

/*
 * Layar TV Vote (prototipe, 24 Des 2026): grafis siaran langsung untuk TV, proyektor atau LED, 16:9 di
 * ukuran apa pun (satuan kontainer, tanpa gulir). Tiga tahap: buka (suara masuk bertambah, hitung mundur,
 * titik Langsung), tutup (suara akhir, menghitung) dan hasil (Juara 3, 2, lalu 1 muncul bergantian).
 * Aturan Vote tetap: nilai 1 sampai 5 per pilihan, layar tidak menayangkan nilai atau urutan sementara,
 * hanya jumlah pemilih, partisipasi per tim, dan tiga juara tanpa angka. Warna dari token KV malam
 * (--mw-media-kv-*) dan warna tim (--mw-group-*). "Kurangi gerak": semua diam, data tidak disimulasikan.
 */

export type VoteTvTahap = "buka" | "tutup" | "hasil";
export type VoteTvOption = { id: string; name: string; /** Nomor tim 1 sampai 6 bila pilihannya tim. */ group?: number };
export type VoteTvTeam = { number: number; name: string; voted: number; members: number };
export type VoteTvData = {
  kind: string;
  title: string;
  description: string;
  session: { index: number; total: number };
  /** Kata untuk pilihan di kalimat: "tim", "foto", "karya". */
  optionNoun: string;
  options: VoteTvOption[];
  voters: number;
  totalVoters: number;
  teams: VoteTvTeam[];
  bod?: { done: number; total: number };
  secondsLeft: number;
  closedAt: string;
  /** Id pilihan, urut Juara 1, 2, 3. */
  winners: string[];
};

const WORDMARK = "/wam/kv/wordmark-shaping-tomorrow.webp";
const TICK_MS = 2600;

const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
const teamStyle = (group?: number) => (group ? ({ "--vt-team": `var(--mw-group-${Math.min(6, Math.max(1, group))})` } as CSSProperties) : undefined);

/** Suara masuk satu per satu dari tim yang belum penuh, berhenti beberapa orang sebelum semua memilih. */
function useLiveCount(data: VoteTvData, running: boolean) {
  const [state, setState] = useState({ voters: data.voters, teams: data.teams, step: 0 });
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setState(prev => {
        if (prev.voters >= data.totalVoters - 3) return prev;
        const open = prev.teams.map((team, i) => ({ team, i })).filter(({ team }) => team.voted < team.members);
        if (!open.length) return prev;
        const pick = open[(prev.step * 5 + 2) % open.length].i;
        return {
          voters: prev.voters + 1,
          teams: prev.teams.map((team, i) => (i === pick ? { ...team, voted: team.voted + 1 } : team)),
          step: prev.step + 1,
        };
      });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [running, data.totalVoters]);
  return state;
}

function useCountdown(start: number, running: boolean) {
  const [left, setLeft] = useState(start);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setLeft(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(id);
  }, [running]);
  return left;
}

function Badge({ option, index, large }: { option: VoteTvOption; index: number; large?: "xl" | "l" }) {
  return (
    <span className={cx(css.badge, !!option.group && css.badgeTeam, large === "xl" && css.badgeXl, large === "l" && css.badgeL)} style={teamStyle(option.group)} aria-hidden="true">
      {option.group ?? index + 1}
    </span>
  );
}

function TopBar({ data, tahap, left }: { data: VoteTvData; tahap: VoteTvTahap; left: number }) {
  return (
    <header className={css.top}>
      <div className={css.brand}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={css.wordmark} src={WORDMARK} width={1200} height={373} alt="Werkudara Annual Meeting 2026, Shaping Tomorrow" />
        <span className={css.brandSep} aria-hidden="true" />
        <div className={css.brandText}>
          <b>{data.kind}</b>
          <span>Sesi {data.session.index} dari {data.session.total}</span>
        </div>
      </div>
      <div className={css.status}>
        {tahap === "buka" && (
          <span className={cx(css.clock, left <= 60 && css.clockHot)}>Sisa waktu <b>{clock(left)}</b></span>
        )}
        {tahap === "tutup" && <span className={css.clock}>Ditutup pukul <b>{data.closedAt}</b></span>}
        {tahap === "hasil" && (
          <span className={css.clock}>
            <b>{data.voters}</b> pemilih{data.bod ? <> dan <b>{data.bod.total}</b> juri BOD</> : null}
          </span>
        )}
        <span className={cx(css.tag, tahap === "tutup" && css.tagQuiet)}>
          {tahap === "buka" && <i className={css.dot} aria-hidden="true" />}
          {tahap === "buka" ? "Langsung" : tahap === "tutup" ? "Ditutup" : "Hasil"}
        </span>
      </div>
    </header>
  );
}

function Ticker({ lead, text, end }: { lead: string; text: string; end: string }) {
  return (
    <footer className={css.ticker}>
      <span className={css.tickLead}>{lead}</span>
      <span className={css.tickMotif} aria-hidden="true" />
      <span className={css.tickText}>{text}</span>
      <span className={css.tickEnd}>{end}</span>
    </footer>
  );
}

function Options({ data, dim }: { data: VoteTvData; dim: boolean }) {
  return (
    <section className={css.list} aria-label="Yang dinilai">
      <p className={css.listLabel}><span>Yang dinilai</span><span>{data.options.length} {data.optionNoun}</span></p>
      <ul className={cx(css.options, dim && css.optionsDim)}>
        {data.options.map((option, i) => (
          <li key={option.id} className={css.option}>
            <Badge option={option} index={i} />
            <span className={css.optName}>{option.name}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Turnout({ voters, total, tahap }: { voters: number; total: number; tahap: VoteTvTahap }) {
  const share = total ? voters / total : 0;
  return (
    <div className={css.turnout} aria-live={tahap === "buka" ? "polite" : undefined}>
      <p className={css.panelLabel}>{tahap === "buka" ? "Suara masuk" : "Suara akhir"}</p>
      <p className={css.bigRow}>
        <b key={voters} className={css.big}>{voters}</b>
        <span className={css.bigOf}>dari {total} pemilih</span>
      </p>
      <div className={css.meter} role="img" aria-label={`${Math.round(share * 100)} persen sudah memilih`}>
        <i style={{ transform: `scaleX(${share})` }} />
      </div>
      <p className={css.meterRow}>
        <span><b>{Math.round(share * 100)}%</b> sudah memilih</span>
        <span>{Math.max(0, total - voters)} belum</span>
      </p>
    </div>
  );
}

function Live({ data, tahap, voters, teams }: { data: VoteTvData; tahap: "buka" | "tutup"; voters: number; teams: VoteTvTeam[] }) {
  return (
    <aside className={css.panel}>
      <Turnout voters={voters} total={data.totalVoters} tahap={tahap} />
      <hr className={css.rule} />
      {tahap === "buka" ? (
        <div>
          <p className={css.panelLabel}>Sudah memilih per tim</p>
          <ul className={css.teams}>
            {teams.map(team => (
              <li key={team.number} className={css.team}>
                <p className={css.teamTop}><b>{team.name}</b><span>{team.voted}/{team.members}</span></p>
                <span className={css.teamBar} aria-hidden="true"><i style={{ transform: `scaleX(${team.members ? team.voted / team.members : 0})` }} /></span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className={css.counting}>
          <p className={css.countH}>Menghitung suara</p>
          <p className={css.countP}>Nilai peserta{data.bod ? " dan juri BOD" : ""} digabung jadi tiga juara.</p>
          <span className={css.scan} aria-hidden="true"><i /></span>
        </div>
      )}
      {data.bod && (
        <p className={css.bod}>
          <b>Juri BOD</b>
          <span>{tahap === "buka" ? data.bod.done : data.bod.total} dari {data.bod.total} sudah menilai</span>
        </p>
      )}
    </aside>
  );
}

function Result({ data }: { data: VoteTvData }) {
  const ranked = data.winners.map(id => data.options.findIndex(option => option.id === id)).filter(i => i >= 0);
  const [first, second, third] = ranked;
  const runner = (index: number | undefined, place: number, delay: number) => index === undefined ? null : (
    <article className={cx(css.runner, css.reveal)} style={{ "--vt-delay": `${delay}ms` } as CSSProperties}>
      <span className={cx(css.place, css.placeQuiet)}>Juara {place}</span>
      <div className={css.runnerBody}>
        <Badge option={data.options[index]} index={index} large="l" />
        <p className={css.runnerName}>{data.options[index].name}</p>
      </div>
    </article>
  );
  return (
    <>
      <div className={css.resultHead}>
        <h1 className={css.resultTitle}>{data.title}</h1>
        <p className={css.resultSub}>Hasil vote</p>
      </div>
      <div className={css.result}>
        {first !== undefined && (
          <article className={cx(css.winner, css.reveal)} style={{ "--vt-delay": "1500ms" } as CSSProperties}>
            <div className={css.winTop}>
              <span className={css.place}>Juara 1</span>
              <Badge option={data.options[first]} index={first} large="xl" />
            </div>
            <p className={css.winName}>{data.options[first].name}</p>
          </article>
        )}
        <div className={css.runners}>
          {runner(second, 2, 800)}
          {runner(third, 3, 200)}
        </div>
      </div>
    </>
  );
}

export function VoteTvScreen({ tahap, data, live = true }: { tahap: VoteTvTahap; data: VoteTvData; live?: boolean }) {
  const reduced = useReducedMotion();
  const running = live && !reduced && tahap === "buka";
  const count = useLiveCount(data, running);
  const left = useCountdown(data.secondsLeft, live && tahap === "buka");
  const noun = data.optionNoun;

  return (
    <main className={css.viewport} data-tahap={tahap}>
      <div className={css.stage}>
        <div className={css.frame}>
          <TopBar data={data} tahap={tahap} left={left} />
          {tahap === "hasil" ? <Result data={data} /> : (
            <div className={css.main}>
              <div className={css.left}>
                <h1 className={css.title}>{data.title}</h1>
                <p className={css.desc}>{data.description}</p>
                <Options data={data} dim={tahap === "tutup"} />
              </div>
              <Live data={data} tahap={tahap} voters={tahap === "buka" ? count.voters : data.voters} teams={tahap === "buka" ? count.teams : data.teams} />
            </div>
          )}
          {tahap === "buka" && <Ticker lead="Cara memilih" text={`Buka aplikasi WAM, masuk Game, lalu Vote. Beri nilai 1 sampai 5 untuk setiap ${noun}.`} end="Hasil tampil setelah vote ditutup" />}
          {tahap === "tutup" && <Ticker lead="Terima kasih" text={`${data.voters} orang sudah memilih ${data.title.toLowerCase()}.`} end="Hasil tampil sebentar lagi" />}
          {tahap === "hasil" && <Ticker lead="Selamat" text={`Tiga juara ${data.title.toLowerCase()}, dari nilai peserta${data.bod ? " dan juri BOD" : ""}.`} end="Angka nilai tidak ditayangkan" />}
        </div>
      </div>
    </main>
  );
}
