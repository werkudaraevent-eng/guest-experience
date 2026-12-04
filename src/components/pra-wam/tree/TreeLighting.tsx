"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, MapPin, Sparkles, UsersRound, X } from "lucide-react";
import { boardCardSize, fitTiles, stopAngle, type Plate, type TreeGuide } from "@/lib/pra-wam/tree-lighting";
import { Cookie } from "./Cookie";
import { XmasTile } from "./XmasCard";
import css from "./tree.module.css";

export type WheelPlate = { plate: Plate; spot: string | null };
export type BoardMember = { name: string; image: string | null; key?: string };

/**
 * The top of a card: the plate's colour as a deep glow over the night card, a string of warm lights
 * along its top, and the symbol as a gold-rimmed ornament (3 Des 2026: calmer than the bright band
 * with holly and a snow cap).
 */
function Band({ children }: { children: React.ReactNode }) {
  return <div className={css.band}>
    <Lights />
    {children}
  </div>;
}
/** The string of warm lights along the top of a card. */
const Lights = () => <span className={css.lights} aria-hidden>{Array.from({ length: 11 }, (_, index) => <i key={index} />)}</span>;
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
export function TreeLighting({ plates, mine, team, guide = null, revealed, storageKey, backHref, spun = false, onSpun }: { plates: WheelPlate[]; mine: number; team: BoardMember[]; guide?: TreeGuide | null; revealed: boolean; storageKey: string; backHref: string; spun?: boolean; onSpun?: () => void }) {
  const [turn, setTurn] = useState(0);
  const [phase, setPhase] = useState<"idle" | "spinning" | "done">("idle");
  // A wheel of few symbols (Kantor Bali: two) shows each one a few times, so it still looks like a wheel.
  const reps = plates.length >= 4 ? 1 : Math.ceil(6 / Math.max(1, plates.length));
  const wheel = Array.from({ length: plates.length * reps }, (_, index) => plates[index % plates.length]);
  const slice = 360 / wheel.length;
  const result = plates[mine];

  // Spun before (on the server, or on this device): the wheel rests on the plate, no second spin.
  const told = useRef(onSpun);
  useEffect(() => { told.current = onSpun; });
  useEffect(() => {
    let here = false;
    try { here = localStorage.getItem(storageKey) === "1"; } catch { /* storage blocked: the server decides */ }
    if (!here && !spun) return;
    if (here && !spun) told.current?.();
    const id = window.setTimeout(() => { setTurn(current => (current ? current : stopAngle(mine, wheel.length, 0))); setPhase(current => (current === "spinning" ? current : "done")); }, 0);
    return () => window.clearTimeout(id);
  }, [storageKey, mine, wheel.length, spun]);

  function spin() {
    if (phase !== "idle") return;
    setPhase("spinning");
    setTurn(stopAngle(mine, wheel.length, 6));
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
      <svg className={css.pointer} viewBox="0 0 40 40" aria-hidden><path d="M20 38 6 10a16 16 0 1 1 28 0Z" fill="var(--tree-pointer)" /><circle cx="20" cy="15" r="5.5" fill="var(--tree-rim)" /></svg>
      <svg className={css.wheel} viewBox="0 0 300 300" role="img" aria-label={phase === "done" ? `Roda berhenti di ${result.plate.name}` : "Roda simbol Natal"}
        style={{ transform: `rotate(${turn}deg)` }} onTransitionEnd={stopped}>
        <circle cx={C} cy={C} r={R + 8} fill="var(--tree-rim)" />
        {wheel.map((item, index) => {
          const from = index * slice, to = from + slice;
          const [x1, y1] = point(from, R), [x2, y2] = point(to, R);
          const [cx, cy] = point(from + slice / 2, R * 0.62);
          return <g key={index}>
            <path d={`M${C} ${C}L${x1} ${y1}A${R} ${R} 0 ${slice > 180 ? 1 : 0} 1 ${x2} ${y2}Z`} fill={item.plate.color} stroke="var(--tree-gold)" strokeWidth="1.2" />
            <g className={css.wheelIcon} style={{ color: item.plate.ink, ["--cut" as string]: item.plate.color }} transform={`translate(${cx - 22} ${cy - 22}) rotate(${from + slice / 2} 22 22)`}><foreignObject width="44" height="44"><Cookie kind={item.plate.cookie} size={44} /></foreignObject></g>
          </g>;
        })}
        <circle cx={C} cy={C} r={R} fill="none" stroke="var(--tree-gold)" strokeWidth="1.5" />
        {Array.from({ length: 24 }, (_, index) => { const [x, y] = point(index * 15 + 7.5, R + 4); return <circle key={index} className={css.rimBulb} cx={x} cy={y} r="2.4" />; })}
        <circle cx={C} cy={C} r="21" fill="var(--tree-rim)" stroke="var(--tree-gold)" strokeWidth="2" />
        <path d="m150 137 3.2 6.8 7.4.8-5.5 5 1.6 7.3-6.7-3.8-6.7 3.8 1.6-7.3-5.5-5 7.4-.8Z" fill="var(--tree-gold)" />
      </svg>
    </div>

    {phase !== "done" && <button type="button" className={css.spin} onClick={spin} disabled={phase === "spinning"}>{phase === "spinning" ? "Memutar…" : "Putar"}</button>}

    {phase === "done" && <section className={`${css.xmas} ${css.result}`} style={plateStyle(result.plate)} aria-live="polite">
      <Band>
        <span className={css.bandPlate}><Cookie kind={result.plate.cookie} size={52} /></span>
        <span className={css.bandText}><small>Kamu dapat</small><strong>{result.plate.name}</strong></span>
      </Band>
      <div className={css.xmasBody}>
        {revealed
          ? <>
            {result.spot
              ? <div className={css.spot}>
                <span className={css.spotPin}><MapPin aria-hidden /></span>
                <small>Tempat dekorasimu</small>
                <strong>{result.spot}</strong>
              </div>
              : <p className={css.wait}>Tempat dekorasimu dibuka setelah semua selesai memutar. Sambil menunggu, kenali teman sekelompokmu dan cari yang juga dapat {result.plate.name}.</p>}
            {guide && (guide.dos.length > 0 || guide.donts.length > 0) && <GuideBlock guide={guide} />}
            <p className={css.teamTitle}><UsersRound aria-hidden />Teman sekelompok ({team.length})</p>
            <ul className={css.team}>{team.map((member, index) => <XmasTile key={member.key ?? `${member.name}-${index}`} name={member.name} image={member.image} />)}</ul>
          </>
          : <p className={css.wait}>Tempat dekorasimu sedang dibuka. Kalau belum muncul, tutup lalu buka lagi halaman ini. Sambil menunggu, cari teman yang juga dapat {result.plate.name}.</p>}
      </div>
    </section>}
    </div>
  </div>;
}

/**
 * What to do and avoid while decorating, under the spot once it is open (4 Des 2026): two quiet
 * boxes, a gold tick for each thing to do and a muted rose cross for each thing to avoid.
 */
function GuideBlock({ guide }: { guide: TreeGuide }) {
  const columns = [
    { key: "do", title: "Do's", items: guide.dos, Icon: Check },
    { key: "dont", title: "Don'ts", items: guide.donts, Icon: X },
  ].filter(column => column.items.length);
  return <section className={css.guide} aria-labelledby="pohon-guide">
    <h2 id="pohon-guide" className={css.guideTitle}>Panduan mendekor</h2>
    {columns.map(({ key, title, items, Icon }) => <div key={key} className={css.guideBox} data-tone={key}>
      <h3>{title}</h3>
      <ul>{items.map((item, index) => <li key={index}><Icon aria-hidden />{item}</li>)}</ul>
    </div>)}
  </section>;
}

/** A string of warm lights across the top of the page, glowing softly (no blinking colours). */
function Garland() {
  const bulbs = Array.from({ length: 17 }, (_, index) => ({ x: 3 + index * 5.9, y: 12 + Math.sin(index * 0.8) * 3.5 + (index % 2) * 2 }));
  return <svg className={css.garland} viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden>
    <path d={`M0 8 ${bulbs.map(bulb => `L${bulb.x} ${bulb.y - 3}`).join(" ")} L100 8`} stroke="#3a3324" strokeWidth=".6" fill="none" vectorEffect="non-scaling-stroke" />
    {bulbs.map((bulb, index) => <ellipse key={index} className={css.bulb} style={{ animationDelay: `${(index % 6) * 0.9}s` }} data-warm={index % 3 === 1 || undefined} cx={bulb.x} cy={bulb.y} rx=".9" ry="1.6" />)}
  </svg>;
}

/** A dark pine at the foot of the page, wrapped in warm lights and topped with a gold star. */
function LitTree({ className }: { className: string }) {
  const lights = [[50, 36], [42, 50], [58, 54], [36, 68], [50, 72], [64, 78], [30, 90], [44, 94], [58, 98], [72, 102], [36, 112], [52, 116], [66, 118]];
  return <svg className={className} viewBox="0 0 100 140" aria-hidden>
    <path d="M50 14 26 52h12L18 84h14L8 122h84L68 84h14L62 52h12Z" fill="#12342a" />
    <path d="M50 14 26 52h12L18 84h14L8 122h84L68 84h14L62 52h12Z" fill="none" stroke="#1d4a3a" strokeWidth="1.5" strokeLinejoin="round" />
    <rect x="45" y="122" width="10" height="13" rx="1.5" fill="#3b2a1c" />
    <path d="M36 56q14 7 28-2M28 88q22 11 46-2M20 116q30 10 60-2" stroke="#e9c27a" strokeWidth=".8" fill="none" opacity=".45" />
    {lights.map(([x, y], index) => <circle key={index} className={css.treeLight} data-warm={index % 3 === 0 || undefined} cx={x} cy={y} r="1.8" />)}
    <path d="m50 2 3 6.4 7 .8-5.2 4.8 1.5 7-6.3-3.6-6.3 3.6 1.5-7-5.2-4.8 7-.8Z" fill="#e9c27a" className={css.star} />
  </svg>;
}

export type BoardPlate = WheelPlate & { size: number; spun: number | null; members: BoardMember[] };

/** The order the tiles pop in at the announcement: one from each card in turn, so all cards fill together. */
function popOrder(plates: BoardPlate[]): Map<string, number> {
  const pairs = plates.flatMap((item, plate) => item.members.map((member, at) => ({ id: `${plate}:${member.key ?? at}`, plate, at })));
  pairs.sort((a, b) => a.at - b.at || a.plate - b.plate);
  return new Map(pairs.map((pair, rank) => [pair.id, rank]));
}

/**
 * The office TV during the event: every plate with its symbol, live. Whoever spins pops into their
 * plate's card at once, as a list tile (a small round avatar, photo or figure, and the name), and the
 * card's place to decorate opens with the first one (with `showCount`, also how many of each have
 * spun). When the panitia press "Selesai memutar", the places of the plates nobody has spun open too.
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
  // Live: the tiles are in the cards as soon as the first person spun, laid out for the full group so nothing moves as the rest arrive.
  const live = revealed || plates.some(item => item.members.length > 0);
  const largest = Math.max(0, ...plates.map(item => item.size));
  const size = boardCardSize(plates.length, largest);
  // The room the groups have, measured on the screen: of 2, 3 or 4 columns of cards the one that gives
  // the people the largest text as list tiles, and the tile layout (columns, row height, font) that goes with it.
  const grid = useRef<HTMLUListElement>(null);
  const [fit, setFit] = useState<{ cols: number; tiles: number; row: number; font: number } | null>(null);
  const longest = Math.max(0, ...plates.flatMap(item => item.members.map(member => member.name.length)));
  useEffect(() => {
    const box = grid.current;
    if (!box || !live) return;
    const measure = () => {
      const head = box.querySelector<HTMLElement>("[data-head]"), foot = box.querySelector<HTMLElement>("[data-foot]");
      if (!head || !box.clientHeight) return;
      const u = Math.min(window.innerWidth, window.innerHeight) / 100;
      const gap = 1.8 * u, padX = 2 * 1.4 * u, padY = 2 * 1 * u, between = 0.9 * u;
      let best = { cols: 3, tiles: 1, row: 0, font: 0 };
      for (let cols = 2; cols <= Math.min(4, plates.length); cols += 1) {
        const rows = Math.ceil(plates.length / cols);
        const width = (box.clientWidth - (cols - 1) * gap) / cols - padX;
        const height = (box.clientHeight - (rows - 1) * gap) / rows - head.offsetHeight - (foot?.offsetHeight ?? 0) - padY;
        if (width <= 0 || height <= 0) continue;
        const tiles = fitTiles(largest, width, height, between, longest);
        if (tiles.font > best.font) best = { cols, tiles: tiles.cols, row: tiles.row, font: tiles.font };
      }
      setFit(current => (current && current.cols === best.cols && current.tiles === best.tiles && current.row === best.row && current.font === best.font ? current : best));
    };
    const frame = requestAnimationFrame(measure);
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); };
  }, [live, largest, longest, plates.length]);
  return <div className={css.board} data-open={live || undefined}>
    <header className={css.boardHead}>
      <span className={css.kicker}><Sparkles aria-hidden />Christmas Tree Lighting</span>
      <h1 style={{ ["--len" as string]: (revealed ? "Temukan kelompok dan tempat dekorasimu" : "Cari teman dengan simbol yang sama").length }}>{revealed ? "Temukan kelompok dan tempat dekorasimu" : "Cari teman dengan simbol yang sama"}</h1>
      {counting && <p className={css.boardTotal} aria-live="polite"><strong>{done}</strong> dari {total} sudah memutar</p>}
    </header>
    <ul ref={grid} className={css.boardGrid} data-open={live || undefined} style={{ ["--cols" as string]: fit?.cols ?? size.cols, ...(fit ? { ["--tcols" as string]: fit.tiles, ["--row-fit" as string]: `${fit.row}px`, ["--fs-fit" as string]: `${fit.font}px` } : {}) }}>{plates.map((item, plateIndex) => <li key={item.plate.cookie} className={css.xmas} data-open={item.members.length > 0 || revealed || undefined} style={plateStyle(item.plate)}>
      <div className={`${css.band} ${css.tvBand}`} data-head>
        <Lights />
        <span className={css.bandPlate}><Cookie kind={item.plate.cookie} size={64} /></span>
        <strong className={css.tvName} style={{ ["--len" as string]: item.plate.name.length }}>{item.plate.name}</strong>
        <span className={css.tvCount}><b>{item.size}</b> orang</span>
      </div>
      {item.members.length
        ? <ul className={css.boardMembers} data-members data-intro={intro || undefined} style={fit ? { ["--rows" as string]: Math.ceil(Math.max(item.size, item.members.length) / fit.tiles) } : undefined}>{item.members.map((member, at) => <XmasTile key={member.key ?? `${member.name}-${at}`} name={member.name} image={member.image} style={{ ["--d" as string]: revealed ? `${Math.round((order.get(`${plateIndex}:${member.key ?? at}`) ?? 0) * step)}ms` : "0ms" }} />)}</ul>
        : revealed
          ? <p className={css.boardEmpty}>Belum ada yang memutar</p>
          : <div className={css.boardWaiting} data-count={counting || undefined}>
          <Cookie kind={item.plate.cookie} size={120} />
          {counting && <div className={css.count}>
            <p><strong>{item.spun}</strong> dari {item.size}</p>
            <span className={css.bar} role="progressbar" aria-valuemin={0} aria-valuemax={item.size} aria-valuenow={item.spun ?? 0} aria-label={`${item.plate.name}: ${item.spun} dari ${item.size} sudah memutar`}><i style={{ width: `${item.size ? Math.round(((item.spun ?? 0) / item.size) * 100) : 0}%` }} /></span>
            <small>sudah memutar</small>
          </div>}
        </div>}
      <div className={css.tvFoot} data-foot data-open={item.spot ? true : undefined}>
        {item.spot
          ? <><MapPin aria-hidden /><span style={{ ["--len" as string]: item.spot.length }}>{item.spot}</span></>
          : <span style={{ ["--len" as string]: 27 }}>Tempat dibuka sebentar lagi</span>}
      </div>
    </li>)}</ul>
  </div>;
}
