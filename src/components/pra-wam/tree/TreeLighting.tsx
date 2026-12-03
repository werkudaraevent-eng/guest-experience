"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, MapPin, Sparkles, UsersRound } from "lucide-react";
import { boardCardSize, fitCards, stopAngle, type Plate } from "@/lib/pra-wam/tree-lighting";
import { Cookie } from "./Cookie";
import { XmasAvatar } from "./XmasCard";
import css from "./tree.module.css";

export type WheelPlate = { plate: Plate; spot: string | null };
export type BoardMember = { name: string; image: string | null; key?: string };

/** The top of a Christmas card in a plate's colour: a string of lights, a sprig of holly, a snow cap along its foot. */
function Band({ children, top = false }: { children: React.ReactNode; top?: boolean }) {
  return <div className={css.band} data-top={top || undefined}>
    <span className={css.lights} aria-hidden>{Array.from({ length: 9 }, (_, index) => <i key={index} />)}</span>
    {children}
    <svg className={css.holly} viewBox="0 0 40 30" aria-hidden><path d="M6 18c4-9 13-12 18-9-3 1-5 4-4 7-4-2-9 0-14 2Zm28 0c-4-9-13-12-18-9 3 1 5 4 4 7 4-2 9 0 14 2Z" fill="#1f8a5a" stroke="#fff" strokeWidth=".8" /><circle cx="17" cy="20" r="3.4" fill="#d7263d" stroke="#fff" strokeWidth=".8" /><circle cx="23" cy="20" r="3.4" fill="#d7263d" stroke="#fff" strokeWidth=".8" /><circle cx="20" cy="15" r="3.4" fill="#e8394f" stroke="#fff" strokeWidth=".8" /></svg>
    <svg className={css.cap} viewBox="0 0 400 18" preserveAspectRatio="none" aria-hidden><path d="M0 18V8c20 6 34 2 50 6s30-8 52-3 34 9 56 3 32-9 54-3 32 8 54 2 34-7 54-2 30 6 46 1v6Z" fill="var(--xmas-paper)" /></svg>
  </div>;
}
const plateStyle = (plate: Plate) => ({ ["--plate" as string]: plate.color, ["--ink" as string]: plate.ink });

const R = 140, C = 150;
/** A point on the wheel, rounded so the server and the browser draw the same numbers. */
const round = (value: number) => Math.round(value * 100) / 100;
const point = (angle: number, radius: number) => [round(C + radius * Math.sin((angle * Math.PI) / 180)), round(C - radius * Math.cos((angle * Math.PI) / 180))];

/**
 * Christmas Tree Lighting (prototype, 3 Des 2026): the session as a page of its own, full screen,
 * without the app's menus (a back button only), lit like a Christmas night: a string of lights
 * along the top and two lit trees at the foot. A wheel of Christmas symbols, each in its colour;
 * "Putar" spins it and it stops on the person's symbol, which the panitia's draw decided
 * beforehand. Then: the symbol. Once the panitia open the spots (on the TV too), the place to
 * decorate and who else has that symbol.
 *
 * `spun`: the server already has this person's spin (any device), so the wheel rests on the symbol.
 * `onSpun` tells the server when the wheel stops (the TV counts and, at the announcement, shows the
 * people who spun); also sent again when only this device remembers the spin.
 */
export function TreeLighting({ plates, mine, team, revealed, storageKey, backHref, spun = false, onSpun }: { plates: WheelPlate[]; mine: number; team: BoardMember[]; revealed: boolean; storageKey: string; backHref: string; spun?: boolean; onSpun?: () => void }) {
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState<"idle" | "spinning" | "done">("idle");
  const slice = 360 / plates.length;
  const result = plates[mine];

  // Spun before (on the server, or on this device): the wheel rests on the plate, no second spin.
  const told = useRef(onSpun);
  useEffect(() => { told.current = onSpun; });
  useEffect(() => {
    let here = false;
    try { here = localStorage.getItem(storageKey) === "1"; } catch { /* storage blocked: the server decides */ }
    if (!here && !spun) return;
    if (here && !spun) told.current?.();
    const id = window.setTimeout(() => { setTurn(current => (current ? current : stopAngle(mine, plates.length, 0))); setPhase(current => (current === "spinning" ? current : "done")); }, 0);
    return () => window.clearTimeout(id);
  }, [storageKey, mine, plates.length, spun]);

  function spin() {
    if (phase !== "idle") return;
    setPhase("spinning");
    setTurn(stopAngle(mine, plates.length, 6));
  }
  function stopped() {
    if (phase !== "spinning") return;
    setPhase("done");
    try { localStorage.setItem(storageKey, "1"); } catch { /* nothing to keep */ }
    if (!spun) onSpun?.();
  }

  return <div className={css.stage}>
    <Garland />
    <LitTree className={css.treeLeft} />
    <LitTree className={css.treeRight} />
    <a className={css.back} href={backHref} aria-label="Kembali"><ChevronLeft aria-hidden /></a>
    <div className={css.page}>
    <header className={css.head}>
      <span className={css.kicker}><Sparkles aria-hidden />Christmas Tree Lighting</span>
      <h1>{phase === "done" ? `Kamu dapat ${result.plate.name}` : "Putar rodanya"}</h1>
      <p>{phase === "done" ? "Simbol ini menunjukkan kelompok dan tempat dekorasimu." : "Simbol yang kamu dapat menentukan kelompokmu."}</p>
    </header>

    <div className={css.wheelBox} data-phase={phase}>
      <svg className={css.pointer} viewBox="0 0 40 40" aria-hidden><path d="M20 38 6 10a16 16 0 1 1 28 0Z" fill="var(--tree-pointer)" /><circle cx="20" cy="15" r="6" fill="#fff" /></svg>
      <svg className={css.wheel} viewBox="0 0 300 300" role="img" aria-label={phase === "done" ? `Roda berhenti di ${result.plate.name}` : "Roda simbol Natal"}
        style={{ transform: `rotate(${turn}deg)` }} onTransitionEnd={stopped}>
        <circle cx={C} cy={C} r={R + 8} fill="var(--tree-rim)" />
        {plates.map((item, index) => {
          const from = index * slice, to = from + slice;
          const [x1, y1] = point(from, R), [x2, y2] = point(to, R);
          const [cx, cy] = point(from + slice / 2, R * 0.62);
          return <g key={item.plate.cookie}>
            <path d={`M${C} ${C}L${x1} ${y1}A${R} ${R} 0 ${slice > 180 ? 1 : 0} 1 ${x2} ${y2}Z`} fill={item.plate.color} stroke="#fff" strokeWidth="2.5" />
            <g className={css.wheelIcon} transform={`translate(${cx - 24} ${cy - 24}) rotate(${from + slice / 2} 24 24)`}><foreignObject width="48" height="48"><Cookie kind={item.plate.cookie} size={48} /></foreignObject></g>
          </g>;
        })}
        {Array.from({ length: 24 }, (_, index) => { const [x, y] = point(index * 15, R + 4); return <circle key={index} className={index % 2 ? css.bulbA : css.bulbB} cx={x} cy={y} r="3.4" />; })}
        <circle cx={C} cy={C} r="22" fill="#fff" stroke="var(--tree-rim)" strokeWidth="5" />
        <path d="m150 136 3.5 7.4 8 .9-6 5.4 1.7 7.9-7.2-4.1-7.2 4.1 1.7-7.9-6-5.4 8-.9Z" fill="#f2c94c" />
      </svg>
    </div>

    {phase !== "done" && <button type="button" className={css.spin} onClick={spin} disabled={phase === "spinning"}>{phase === "spinning" ? "Memutar…" : "Putar"}</button>}

    {phase === "done" && <section className={`${css.xmas} ${css.result}`} style={plateStyle(result.plate)} aria-live="polite">
      <Band>
        <span className={css.bandPlate}><Cookie kind={result.plate.cookie} size={52} /></span>
        <span className={css.bandText}><small>Kamu dapat</small><strong>{result.plate.name}</strong></span>
      </Band>
      <div className={css.xmasBody}>
        {revealed && result.spot
          ? <>
            <p className={css.spot}><MapPin aria-hidden /><span>Tempat dekorasimu<strong>{result.spot}</strong></span></p>
            <p className={css.teamTitle}><UsersRound aria-hidden />Teman sekelompok ({team.length})</p>
            <div className={css.team}>{team.map((member, index) => <XmasAvatar key={member.key ?? `${member.name}-${index}`} name={member.name} image={member.image} />)}</div>
          </>
          : <p className={css.wait}>Tempat dekorasi diumumkan panitia setelah semua selesai memutar. Sambil menunggu, cari teman yang juga dapat {result.plate.name}.</p>}
      </div>
    </section>}
    </div>
  </div>;
}

/** A string of lights across the top of the page, the bulbs twinkling in turn. */
function Garland() {
  const bulbs = Array.from({ length: 15 }, (_, index) => ({ x: 4 + index * 6.6, y: 14 + Math.sin(index * 0.9) * 5 + (index % 2) * 3 }));
  const colors = ["#f2c94c", "#d7263d", "#7fd3ff", "#4fd18b", "#ff8ad1"];
  return <svg className={css.garland} viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden>
    <path d={`M0 10 ${bulbs.map(bulb => `L${bulb.x} ${bulb.y - 4}`).join(" ")} L100 10`} stroke="#2f4a35" strokeWidth=".6" fill="none" vectorEffect="non-scaling-stroke" />
    {bulbs.map((bulb, index) => <ellipse key={index} className={css.bulb} style={{ animationDelay: `${(index % 5) * 0.28}s`, fill: colors[index % colors.length], color: colors[index % colors.length] }} cx={bulb.x} cy={bulb.y} rx="1.1" ry="2" />)}
  </svg>;
}

/** A Christmas tree with twinkling lights and a star, for the foot of the page. */
function LitTree({ className }: { className: string }) {
  const lights = [[50, 38], [40, 52], [60, 56], [34, 70], [52, 74], [68, 80], [28, 92], [46, 96], [64, 100], [78, 104], [38, 114], [58, 118]];
  const colors = ["#f2c94c", "#d7263d", "#7fd3ff", "#ffffff"];
  return <svg className={className} viewBox="0 0 100 140" aria-hidden>
    <path d="M50 14 26 52h12L18 84h14L8 122h84L68 84h14L62 52h12Z" fill="#1d6b45" />
    <path d="M50 14 26 52h12L18 84h14L8 122h84L68 84h14L62 52h12Z" fill="none" stroke="#2f8f57" strokeWidth="2" strokeLinejoin="round" />
    <rect x="44" y="122" width="12" height="14" rx="2" fill="#6b4226" />
    <path d="M34 60q16 8 32-2M26 92q24 12 50-2" stroke="#f2c94c" strokeWidth="1.4" strokeDasharray="2 3" fill="none" opacity=".7" />
    {lights.map(([x, y], index) => <circle key={index} className={css.bulb} style={{ animationDelay: `${(index % 4) * 0.35}s`, fill: colors[index % colors.length], color: colors[index % colors.length] }} cx={x} cy={y} r="2.6" />)}
    <path d="m50 2 3 6.4 7 .8-5.2 4.8 1.5 7-6.3-3.6-6.3 3.6 1.5-7-5.2-4.8 7-.8Z" fill="#f2c94c" className={css.star} />
  </svg>;
}

export type BoardPlate = WheelPlate & { size: number; spun: number | null; members: BoardMember[] };

/** The order the avatars pop in at the announcement: one from each card in turn, so all cards fill together. */
function popOrder(plates: BoardPlate[]): Map<string, number> {
  const pairs = plates.flatMap((item, plate) => item.members.map((member, at) => ({ id: `${plate}:${member.key ?? at}`, plate, at })));
  pairs.sort((a, b) => a.at - b.at || a.plate - b.plate);
  return new Map(pairs.map((pair, rank) => [pair.id, rank]));
}

/**
 * The office TV during the event: every plate with its symbol. Before the announcement only the
 * plates, so no group is given away early (with `showCount`, how many of each have spun, no names).
 * When the panitia press "Selesai memutar", each plate's place to decorate and the people who spun,
 * popping in one by one as round avatars with a Santa hat (photo or figure).
 */
export function TreeBoard({ plates, revealed, showCount = false }: { plates: BoardPlate[]; revealed: boolean; showCount?: boolean }) {
  // The pop-in plays for the announcement only: someone who spins later just appears.
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setIntro(!revealed), revealed ? 14_000 : 0);
    return () => window.clearTimeout(id);
  }, [revealed]);
  const order = popOrder(plates);
  const step = Math.min(220, 10_000 / Math.max(1, order.size));
  const counting = !revealed && showCount && plates.every(item => item.spun !== null);
  const total = plates.reduce((sum, item) => sum + item.size, 0), done = plates.reduce((sum, item) => sum + (item.spun ?? 0), 0);
  const largest = Math.max(0, ...plates.map(item => item.members.length));
  const size = boardCardSize(plates.length, largest);
  // The room the groups have, measured on the screen: of 2, 3 or 4 columns the one that gives the
  // largest avatars under each card's band, and the avatars as large as fit.
  const grid = useRef<HTMLUListElement>(null);
  const [fit, setFit] = useState<{ cols: number; card: number } | null>(null);
  useEffect(() => {
    const box = grid.current;
    if (!box || !revealed) return;
    const measure = () => {
      const band = box.querySelector<HTMLElement>("[data-top]");
      if (!band || !box.clientHeight) return;
      const u = Math.min(window.innerWidth, window.innerHeight) / 100;
      const gap = 2.4 * u, pad = 2 * 1.8 * u;
      let best = { cols: 3, card: 0 };
      for (let cols = 2; cols <= Math.min(4, plates.length); cols += 1) {
        const rows = Math.ceil(plates.length / cols);
        const width = (box.clientWidth - (cols - 1) * gap) / cols - pad;
        const height = (box.clientHeight - (rows - 1) * gap) / rows - band.offsetHeight - pad;
        if (width <= 0 || height <= 0) continue;
        const card = fitCards(largest, width, height, 1.6 * u, 2.8 * u, 1);
        if (card > best.card) best = { cols, card };
      }
      setFit(current => (current && current.cols === best.cols && current.card === best.card ? current : best));
    };
    const frame = requestAnimationFrame(measure);
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); };
  }, [revealed, largest, plates.length]);
  return <div className={css.board} data-open={revealed || undefined}>
    <header className={css.boardHead}>
      <span className={css.kicker}><Sparkles aria-hidden />Christmas Tree Lighting</span>
      <h1>{revealed ? "Temukan kelompok dan tempat dekorasimu" : "Cari teman dengan simbol yang sama"}</h1>
      {counting && <p className={css.boardTotal} aria-live="polite"><strong>{done}</strong> dari {total} sudah memutar</p>}
    </header>
    <ul ref={grid} className={css.boardGrid} data-open={revealed || undefined} style={{ ["--cols" as string]: fit?.cols ?? size.cols, ["--card" as string]: fit?.card ? `${fit.card}px` : `calc(${size.card} * var(--u))` }}>{plates.map((item, plateIndex) => <li key={item.plate.cookie} className={css.xmas} data-open={revealed || undefined} style={plateStyle(item.plate)}>
      <Band top>
        <span className={css.bandPlate}><Cookie kind={item.plate.cookie} size={64} /></span>
        <span className={css.bandText}>
          <strong>{item.plate.name}</strong>
          {!revealed && !counting && <span>{item.size} orang</span>}
          <span className={css.bandSpot} data-open={revealed || undefined}>{revealed && item.spot ? <><MapPin aria-hidden />{item.spot}</> : "Tempat dibuka sebentar lagi"}</span>
        </span>
      </Band>
      {revealed
        ? item.members.length
          ? <div className={css.boardMembers} data-members data-intro={intro || undefined}>{item.members.map((member, at) => <span key={member.key ?? `${member.name}-${at}`} className={css.pop} style={{ ["--d" as string]: `${Math.round((order.get(`${plateIndex}:${member.key ?? at}`) ?? 0) * step)}ms` }}><XmasAvatar name={member.name} image={member.image} /></span>)}</div>
          : <p className={css.boardEmpty}>Belum ada yang memutar</p>
        : <div className={css.boardWaiting} data-count={counting || undefined}>
          <Cookie kind={item.plate.cookie} size={120} />
          {counting && <div className={css.count}>
            <p><strong>{item.spun}</strong> dari {item.size}</p>
            <span className={css.bar} role="progressbar" aria-valuemin={0} aria-valuemax={item.size} aria-valuenow={item.spun ?? 0} aria-label={`${item.plate.name}: ${item.spun} dari ${item.size} sudah memutar`}><i style={{ width: `${item.size ? Math.round(((item.spun ?? 0) / item.size) * 100) : 0}%` }} /></span>
            <small>sudah memutar</small>
          </div>}
        </div>}
    </li>)}</ul>
  </div>;
}
