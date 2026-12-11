"use client";

import { Maximize } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { GoldMark, GoldRule, NightSky, Sparkle } from "./Ornament";
import type { Wish, WishSource } from "./source";
import type { WallShow } from "@/lib/up/album";
import { countWords } from "@/lib/up/words";
import { WishCloud } from "./WishCloud";
import { CTL_HEADING, Footer, Polaroid, type WishHeading } from "./WishingCorner";
import css from "./wishing.module.css";

/**
 * A wish without a photo is a short, wide card (one cell, a few words fit on two lines); a wish with a photo is a polaroid two
 * cells tall (11 Dec 2026: three-word wishes made the old tall cards look empty). This is a cell's width over its height.
 */
const CELL_RATIO = 1.45;

/**
 * How many cells across and down fit the space the wall has, whatever the screen: as many as stay readable from across a room
 * (a cell at least 21% of the screen's short side wide), and among those the largest. Rows come in pairs, so a photo (two rows)
 * always has room. A 1920×1080 TV gets 7 × 4 cells (28: about 24 wishes with some photos), a TV turned upright 3 × 8.
 */
export function wallLayout(width: number, height: number, short: number): { cols: number; rows: number; cellW: number; cellH: number } {
  const gap = short * 0.03;
  let best = { cols: 1, rows: 2, cellW: 0, cellH: 0 };
  let bestCount = 0;
  for (let cols = 1; cols <= 8; cols++) for (let rows = 2; rows <= 8; rows += 2) {
    const cellW = (width - gap * (cols - 1)) / cols, cellH = (height - gap * (rows - 1)) / rows;
    const w = Math.min(cellW, cellH * CELL_RATIO);
    if (w < short * 0.21 && cols * rows > 2) continue;
    const count = cols * rows;
    if (count > bestCount || (count === bestCount && w > best.cellW)) { best = { cols, rows, cellW: w, cellH: w / CELL_RATIO }; bestCount = count; }
  }
  if (!bestCount) { const cellH = (height - gap) / 2; best = { cols: 1, rows: 2, cellW: Math.min(width, cellH * CELL_RATIO), cellH: Math.min(width, cellH * CELL_RATIO) / CELL_RATIO }; }
  return best;
}

export type Placed<T> = { item: T; row: number; col: number; tall: boolean };

/**
 * The wishes, newest first, laid into pages of cols × rows cells: each takes the first free place reading across; a photo takes
 * two cells, one under the other. A page is filled before the next starts: when a wish has no place left, the next few that
 * do fit fill the gaps (a three-word wish into the last single cells), so a page has no holes and the order moves little.
 */
export function wallPages<T>(items: readonly T[], tallOf: (item: T) => boolean, cols: number, rows: number, lookahead = 12): Placed<T>[][] {
  const pages: Placed<T>[][] = [];
  const left = [...items];
  while (left.length) {
    const free = Array.from({ length: rows }, () => Array<boolean>(cols).fill(true));
    const page: Placed<T>[] = [];
    const place = (tall: boolean): { row: number; col: number } | null => {
      for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        if (!free[row][col] || (tall && (row + 1 >= rows || !free[row + 1][col]))) continue;
        return { row, col };
      }
      return null;
    };
    let skipped = 0;
    for (let index = 0; index < left.length && skipped <= lookahead;) {
      const item = left[index];
      const tall = tallOf(item) && rows >= 2;
      const spot = place(tall);
      if (!spot) { skipped++; index++; continue; }
      free[spot.row][spot.col] = false;
      if (tall) free[spot.row + 1][spot.col] = false;
      page.push({ item, ...spot, tall });
      left.splice(index, 1);
    }
    if (!page.length) left.shift(); // a wish that fits nowhere (a photo on a one-row wall) is not drawn
    else pages.push(page);
  }
  return pages;
}
const PAGE_SECONDS = 12;
/** After a new wish, the newest page stays this long before the older ones start turning again. */
const HOLD_SECONDS = 20;
/** The words that drift across the empty wall, from the key visual, with their Indonesian twins. */
const DRIFT = ["Hope", "Harapan", "Gratitude", "Syukur", "Love", "Kasih", "Togetherness", "Damai", "Peace", "Sukacita"];

/** A small, steady tilt per wish (the same every time it is drawn), between -3 and 3 degrees. */
function tiltOf(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return ((Math.abs(hash) % 61) - 30) / 10;
}

const enterFull = () => { if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined); };
const framed = () => { try { return window.self !== window.top; } catch { return true; } };
const onFullscreen = (notify: () => void) => { document.addEventListener("fullscreenchange", notify); return () => document.removeEventListener("fullscreenchange", notify); };

/**
 * The wall on a TV (11 Dec 2026): a browser lets a page fill the screen only after a click or a key, so a small button in the
 * bottom right corner does it (F toggles it too); the button is gone while the screen is full. The pointer hides after 3 s
 * still, and the screen is asked to stay awake while the wall is open.
 */
export function WallScreen() {
  const full = useSyncExternalStore(onFullscreen, () => !!document.fullscreenElement, () => true);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key !== "f" && event.key !== "F") return;
      if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
      else enterFull();
    };
    window.addEventListener("keydown", key);
    let idle = 0;
    const still = () => { document.documentElement.dataset.still = ""; };
    const moved = () => { delete document.documentElement.dataset.still; window.clearTimeout(idle); idle = window.setTimeout(still, 3000); };
    window.addEventListener("pointermove", moved);
    moved();
    let lock: { release: () => Promise<void> } | null = null;
    const awake = () => {
      const wake = (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
      if (document.visibilityState === "visible") void wake?.request("screen").then(held => { lock = held; }).catch(() => undefined);
    };
    awake();
    document.addEventListener("visibilitychange", awake);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointermove", moved);
      document.removeEventListener("visibilitychange", awake);
      window.clearTimeout(idle);
      delete document.documentElement.dataset.still;
      void lock?.release().catch(() => undefined);
    };
  }, []);
  // Inside /portrait (a TV standing upright) the frame around has its own button.
  return full || framed() ? null : <button type="button" className={css.fullButton} onClick={enterFull} aria-label="Layar penuh" title="Layar penuh (F)">
    <Maximize size={18} aria-hidden />
  </button>;
}

/**
 * The Wishing Wall for the main screen (10 Dec 2026, key visual "A Thousand Wishes — One Christmas, One Light"). Before the
 * first wish it is an invitation: the title large, the QR large, words of hope drifting. Then the newest wishes as cards,
 * as many as the screen holds, a new one landing at the front the moment it is sent; older pages turn while it is quiet.
 */
export function WishingWall({ qr, address, source, heading = CTL_HEADING }: { qr: string; address: string; source: WishSource; heading?: WishHeading }) {
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [total, setTotal] = useState(0);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(0);
  const [fresh, setFresh] = useState<string | null>(null);
  const lastNew = useRef(0);
  const known = useRef<Set<string> | null>(null);
  const area = useRef<HTMLElement>(null);
  const [layout, setLayout] = useState({ cols: 6, rows: 4, cellW: 0, cellH: 0 });

  const [show, setShow] = useState<WallShow>("auto");
  const [video, setVideo] = useState<string | null>(null);
  useEffect(() => source.watch((list, all, plays, film) => {
    setShow(plays ?? "auto");
    setVideo(film ?? null);
    if (known.current) {
      const arrived = list.find(wish => !known.current?.has(wish.id));
      if (arrived) { setFresh(arrived.id); setPage(0); lastNew.current = Date.now(); window.setTimeout(() => setFresh(current => current === arrived.id ? null : current), 6000); }
    }
    known.current = new Set(list.map(wish => wish.id));
    setWishes(list);
    setTotal(all);
    setReady(true);
  }), [source]);

  // The cards follow the screen: measured on open and whenever the window changes (a TV turned, a projector, a laptop).
  const empty = ready && wishes.length === 0;
  useEffect(() => {
    const node = area.current;
    if (!node) return;
    const measure = () => {
      const { width, height } = node.getBoundingClientRect();
      if (width > 0 && height > 0) setLayout(wallLayout(width, height, Math.min(window.innerWidth, window.innerHeight)));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(node);
    return () => watch.disconnect();
  }, [empty, ready]);

  const laid = useMemo(() => wallPages(wishes, wish => !!wish.photo, layout.cols, layout.rows), [wishes, layout.cols, layout.rows]);
  // The last slide (11 Dec 2026): the words written most, once there are a few to show.
  // The same words keep the same list (the wall asks every few seconds): the cloud is laid out again only when they change.
  const wordsKey = useMemo(() => JSON.stringify(countWords(wishes.map(wish => wish.message), 90)), [wishes]);
  const words = useMemo(() => JSON.parse(wordsKey) as ReturnType<typeof countWords>, [wordsKey]);
  // What plays, as set in the admin (11 Dec 2026): the cards, then the cloud, then the video (auto); or one of them alone.
  // One asked for and missing (no words yet, no video) falls back to the cards.
  const videoOnly = show === "video" && !!video;
  const cloudOnly = show === "words" && words.length > 0;
  const cloud = !videoOnly && (cloudOnly || (show === "auto" && words.length >= 3));
  const film = videoOnly || (show === "auto" && !!video);
  const cardPages = videoOnly || cloudOnly ? 0 : Math.max(1, laid.length);
  const pages = cardPages + (cloud ? 1 : 0) + (film ? 1 : 0);
  // A page past the end (fewer wishes, a smaller screen) shows the first.
  const at = page < pages ? page : 0;
  const shown = laid[at] ?? [];
  const showCloud = cloud && at === cardPages;
  const showVideo = film && at === pages - 1;
  const next = () => setPage(current => (current + 1) % Math.max(1, pages));
  useEffect(() => {
    // The video turns the page itself when it ends; every other slide stays PAGE_SECONDS.
    if (pages < 2 || showVideo) return;
    const timer = window.setInterval(() => {
      if (Date.now() - lastNew.current < HOLD_SECONDS * 1000) return;
      setPage(current => (current + 1) % pages);
    }, PAGE_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [pages, showVideo]);

  // Until the list is read, only the sky: no flash of an empty count before the first wishes arrive.
  if (!ready) return <main className={css.wall}><NightSky /><WallScreen /></main>;

  // The video (11 Dec 2026): the whole screen; alone it loops, in turn it hands over when it ends.
  if (video && (videoOnly || (showVideo && !empty))) return <main className={`${css.wall} ${css.wallCloud}`}>
    <NightSky />
    <WallScreen />
    <WallVideo key={video} src={video} loop={videoOnly} onEnd={next} />
  </main>;

  if (empty) return <main className={`${css.wall} ${css.wallEmpty}`}>
    <NightSky />
    <WallScreen />
    <div className={css.drift} aria-hidden>
      {DRIFT.map((word, index) => <span key={word} style={{ left: `${index % 2 ? 74 + (index * 7) % 20 : 3 + (index * 9) % 20}%`, top: `${(index * 29) % 80 + 6}%`, animationDelay: `${index * -2.2}s` }}>{word}</span>)}
    </div>
    <section className={css.invite}>
      <GoldMark className={css.inviteMark} />
      <p className={css.brand}>Werkudara Group</p>
      <h1 className={css.inviteTitle}>{heading.title}</h1>
      {heading.tagline && <p className={`${css.script} ${css.inviteScript}`}>{heading.tagline}</p>}
      <GoldRule className={css.inviteRule} />
      <div className={css.inviteQr}>
        <span className={css.qrFrame}><span className={css.qrCode} dangerouslySetInnerHTML={{ __html: qr }} /></span>
        <div className={css.inviteText}>
          <p className={css.inviteLead}>Jadilah cahaya pertama malam ini.</p>
          <ol className={css.inviteSteps}>
            <li><b>1</b>Scan kode ini dengan kamera HP</li>
            <li><b>2</b>Tulis doa dan harapan Natalmu</li>
            <li><b>3</b>Lihat harapanmu menyala di layar ini</li>
          </ol>
          <p className={css.inviteAddress}>{address}</p>
        </div>
      </div>
    </section>
    <Footer className={css.wallSteps} />
  </main>;

  // The cloud slide fills the screen (11 Dec 2026): no header, so the horse the words make reads whole.
  if (showCloud) return <main className={`${css.wall} ${css.wallCloud}`}>
    <NightSky />
    <WallScreen />
    <section className={css.cloudScreen} aria-label="Kata yang paling sering dituliskan">
      <WishCloud key={`cloud-${at}`} words={words} wishes={wishes.filter(wish => wish.message.trim()).length} />
    </section>
  </main>;

  return <main className={css.wall}>
    <NightSky />
    <WallScreen />
    <header className={css.wallHead}>
      <GoldMark className={css.wallMark} />
      <div className={css.wallHeading}>
        <p className={css.brand}>Werkudara Group</p>
        <h1 className={css.wallTitle}>{heading.title}</h1>
        {heading.tagline && <p className={`${css.script} ${css.wallScript}`}>{heading.tagline}</p>}
      </div>
      <div className={css.wallCount} aria-live="polite">
        <Sparkle className={css.countStar} />
        <strong>{total}</strong>
        <span>harapan menyala</span>
      </div>
      <aside className={css.wallQr} aria-label="Kirim harapanmu">
        <span className={css.qrFrame}><span className={css.qrCode} dangerouslySetInnerHTML={{ __html: qr }} /></span>
        <span className={css.qrText}><strong>Scan untuk menulis harapan</strong><span>{address}</span></span>
      </aside>
    </header>

    <section ref={area} className={css.wallArea} aria-label="Harapan terbaru">
      {layout.cellW > 0 && <div className={css.wallGrid} key={`${at}-${layout.cols}x${layout.rows}`}
        style={{ gridTemplateColumns: `repeat(${layout.cols}, ${layout.cellW}px)`, gridTemplateRows: `repeat(${layout.rows}, ${layout.cellH}px)` }}>
        {shown.map(({ item: wish, row, col, tall }) => <div key={wish.id} className={css.wallCell} style={{ gridRow: `${row + 1} / span ${tall ? 2 : 1}`, gridColumn: col + 1 }}>
          <Polaroid wish={wish} tilt={tiltOf(wish.id) * (tall ? 1 : .6)} fresh={wish.id === fresh} fit />
        </div>)}
      </div>}
    </section>

    <div className={css.wallFoot}>
      {pages > 1 ? <nav className={css.wallPages} aria-label="Halaman">
        {Array.from({ length: pages }, (_, index) => <span key={index} className={css.pageDot} data-on={index === at || undefined} />)}
      </nav> : <span />}
      <Footer className={css.wallSteps} />
    </div>
  </main>;
}

/**
 * The wall's video (11 Dec 2026): as large as the screen allows, with its sound when the browser lets it (a click on the
 * wall's screen button counts), else silent. It hands over when it ends or cannot play.
 */
function WallVideo({ src, loop, onEnd }: { src: string; loop: boolean; onEnd: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const player = ref.current;
    if (!player) return;
    player.muted = false;
    void player.play().catch(() => { player.muted = true; void player.play().catch(() => undefined); });
  }, [src]);
  return <video ref={ref} className={css.wallVideo} src={src} autoPlay playsInline loop={loop} preload="auto"
    onEnded={loop ? undefined : onEnd} onError={loop ? undefined : onEnd} />;
}
