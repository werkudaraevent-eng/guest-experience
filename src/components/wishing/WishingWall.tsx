"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { GoldMark, GoldRule, NightSky, Sparkle } from "./Ornament";
import type { Wish, WishSource } from "./source";
import { CTL_HEADING, Footer, Polaroid, type WishHeading } from "./WishingCorner";
import css from "./wishing.module.css";

/** A card's width over its height. */
const CARD_RATIO = 0.8;

/**
 * How many cards across and down fit the space the wall has, whatever the screen: as many as stay readable from across a
 * room (a card at least 26% of the screen's short side wide), and among those the largest. A 16:9 TV gets 5 × 2, a TV turned
 * upright 3 × 3, a laptop 6 × 2.
 */
export function wallLayout(width: number, height: number, short: number): { cols: number; rows: number; cardW: number; cardH: number } {
  const gap = short * 0.03;
  let best = { cols: 1, rows: 1, cardW: Math.min(width, height * CARD_RATIO), cardH: Math.min(width, height * CARD_RATIO) / CARD_RATIO };
  let bestCount = 0;
  for (let cols = 1; cols <= 8; cols++) for (let rows = 1; rows <= 5; rows++) {
    const cellW = (width - gap * (cols - 1)) / cols, cellH = (height - gap * (rows - 1)) / rows;
    const cardW = Math.min(cellW, cellH * CARD_RATIO);
    if (cardW < short * 0.26 && cols * rows > 1) continue;
    const count = cols * rows;
    if (count > bestCount || (count === bestCount && cardW > best.cardW)) { best = { cols, rows, cardW, cardH: cardW / CARD_RATIO }; bestCount = count; }
  }
  return best;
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
  const [layout, setLayout] = useState({ cols: 5, rows: 2, cardW: 0, cardH: 0 });

  useEffect(() => source.watch((list, all) => {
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

  const perPage = layout.cols * layout.rows;
  const pages = Math.max(1, Math.ceil(wishes.length / perPage));
  useEffect(() => {
    if (pages < 2) return;
    const timer = window.setInterval(() => {
      if (Date.now() - lastNew.current < HOLD_SECONDS * 1000) return;
      setPage(current => (current + 1) % pages);
    }, PAGE_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [pages]);
  // A page past the end (fewer wishes, a smaller screen) shows the first.
  const at = page < pages ? page : 0;
  const shown = useMemo(() => wishes.slice(at * perPage, at * perPage + perPage), [wishes, at, perPage]);

  // Until the list is read, only the sky: no flash of an empty count before the first wishes arrive.
  if (!ready) return <main className={css.wall}><NightSky /></main>;

  if (empty) return <main className={`${css.wall} ${css.wallEmpty}`}>
    <NightSky />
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

  return <main className={css.wall}>
    <NightSky />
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
      {layout.cardW > 0 && <div className={css.wallGrid} key={`${at}-${perPage}`}
        style={{ gridTemplateColumns: `repeat(${layout.cols}, ${layout.cardW}px)`, gridTemplateRows: `repeat(${layout.rows}, ${layout.cardH}px)` }}>
        {shown.map(wish => <Polaroid key={wish.id} wish={wish} tilt={tiltOf(wish.id)} fresh={wish.id === fresh} fit />)}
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
