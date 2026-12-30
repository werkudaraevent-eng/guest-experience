"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Minus, Plus } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { IconButton } from "@/components/main-wam/ui";
import { cellBounds, cellLabel, gridGeometry } from "@/lib/main-wam/momen/mosaic";
import { moveCell, tapCell } from "@/lib/main-wam/momen/mosaic-pick";
import { cellsInView, lightFor, lightLeft, maxZoom, SHARP_LIMIT, SHEET_TILE_PX, sheetOf, sheetSpot, sharpnessFor, zoomStep, type Sharpness } from "@/lib/main-wam/momen/mosaic-stages";
import type { MosaicManifest, MosaicTile } from "@/lib/main-wam/momen/types";
import { isDemoFile } from "@/lib/main-wam/momen/viewer";
import { mainWamApi } from "@/lib/routes";
import css from "./mosaic.module.css";

/*
 * The Mozaik drawn on one <canvas> (RISET §9: never hundreds of animated elements): cells square,
 * the grid fills a box of the grid's own shape. Every photo is in its own colours (owner, 29 Dec 2026): dark photos make the
 * letters and light ones the ground (placeEntries), helped along by a little shade and light (lightFor), never by a colour.
 * Empty cells are faint squares, a letter's in one soft colour, so the text reads even with no photo at all. The small
 * pictures come in sheets of 100 (or one by one before migration 202612290070) and are kept, so a refresh draws only what changed. Zoom with two fingers, a double tap or + / −, up to
 * one photo nearly filling the canvas (owner, 29 Dec 2026); pan by scrolling. The canvas is only as large as what is on the
 * screen and is drawn again as it scrolls. Zoomed in, the photos in view are fetched sharp and the
 * shade and light fade away.
 * "Tandai fotoku": one's own cells ringed in gold (numbered when zoomed).
 * A tap (a press that stays put and lets go quickly, one finger; not a pan, a pinch or a double tap) on a cell with a photo calls
 * `onOpen` (the viewer); the arrow keys move a ring over the cells with a photo and Enter opens it.
 */

const PAD = 2;
/** Between the photos: a hair when the whole is seen (white lines would wash the letters out), clear once zoomed in. */
export const gapAt = (zoom: number) => (zoom > 1 ? 2 : 0.5);
/** The shade in the letters and the light around them: warm, near black and near white. */
const SHADE = "#140A06", GLOW = "#FFF6EA";

type Colors = { focus: string; outline: string; gold: string; goldSoft: string; letter: string; loading: string };

function rgba(color: string, alpha: number): string {
  const value = color.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const full = hex[1].length === 3 ? hex[1].split("").map(char => char + char).join("") : hex[1];
    return `rgba(${parseInt(full.slice(0, 2), 16)}, ${parseInt(full.slice(2, 4), 16)}, ${parseInt(full.slice(4, 6), 16)}, ${alpha})`;
  }
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(value);
  if (rgb) { const [r, g, b] = rgb[1].split(/[ ,/]+/); return `rgba(${r}, ${g}, ${b}, ${alpha})`; }
  return value;
}

function readColors(element: HTMLElement): Colors {
  const style = getComputedStyle(element);
  // The tokens are always set under the theme root; "transparent" only keeps a bare test element from throwing.
  const token = (name: string) => style.getPropertyValue(name).trim() || "transparent";
  const gold = token("--mw-gold");
  const letter = token("--mw-mosaic-1");
  return {
    focus: token("--mw-focus"), outline: rgba(token("--mw-outline-2"), 0.55), gold, goldSoft: rgba(gold, 0.35),
    letter: rgba(letter, 0.2), loading: rgba(letter, 0.4),
  };
}

/** Press and release within this many px and this many ms: a tap. More is a pan, a pinch or a long press. */
export const TAP_MOVE_PX = 8;
export const TAP_MAX_MS = 600;
/** A double tap goes this near, to where it was tapped. */
export const DOUBLE_TAP_ZOOM = 4;
/** The sharp photos are fetched once the canvas has stood still this long. */
const SETTLE_MS = 140;
/** Sharp photos kept, per size (a decoded large photo takes some 8 MB of a phone's memory). */
const KEEP = { kecil: SHARP_LIMIT.kecil + 20, besar: SHARP_LIMIT.besar } as const;

/** The address of a photo's sharper copy; null for a sample picture, which is sharp already. */
function sharpAddress(tile: MosaicTile, size: Exclude<Sharpness, "lembar">): string | null {
  if (isDemoFile(tile.src)) return null;
  return tile.other ? mainWamApi.mosaicPhotoView(tile.id, size === "besar" ? "sedang" : "kecil") : mainWamApi.photoFile(tile.id, size);
}
/** A tap waits this long for a second one (double tap = zoom) before it opens a photo. */
export const TAP_WAIT_MS = 260;

export function MosaicCanvas({ manifest, mark, zoom, onZoom, focus, label, onOpen }: {
  manifest: MosaicManifest;
  /** "Tandai fotoku". */
  mark: boolean;
  zoom: number;
  onZoom: (zoom: number) => void;
  /** A cell to bring into view (a photo of one's own chosen in the strip). */
  focus: number | null;
  label: string;
  /** A tile was chosen (tap, or Enter on the keyboard ring). */
  onOpen?: (tile: MosaicTile) => void;
}) {
  const t = useT();
  const { lang } = useLang();
  const inner = useRef<HTMLDivElement>(null);
  const tap = useRef<{ id: number; x: number; y: number; at: number; touch: boolean } | null>(null);
  const waiting = useRef<number | undefined>(undefined);
  const [active, setActive] = useState<number | null>(null);
  const helpId = useId();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const images = useRef(new Map<string, HTMLImageElement>());
  const frame = useRef(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [, setLoaded] = useState(0);
  const most = maxZoom(manifest.columns);
  /** The point that stays under the finger while the zoom changes: where it is in the view (px) and in the mosaic (0 to 1). */
  const anchor = useRef<{ x: number; y: number; atX: number; atY: number } | null>(null);
  const sharp = useRef({ kecil: new Map<string, HTMLImageElement>(), besar: new Map<string, HTMLImageElement>() });
  const settle = useRef<number | undefined>(undefined);
  const drawNow = useRef<() => void>(() => undefined);
  const requestDraw = useCallback(() => { cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(() => drawNow.current()); }, []);

  const tiles = useMemo(() => new Map(manifest.tiles.map(tile => [tile.cell, tile])), [manifest.tiles]);
  const mine = useMemo(() => manifest.tiles.filter(tile => tile.mine).map(tile => tile.cell).sort((a, b) => a - b), [manifest.tiles]);

  // The box's size (it changes with the screen, the zoom, full screen).
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The pictures: one image per sheet (or per photo), kept; a new one asks for a redraw when it has loaded.
  useEffect(() => {
    for (const src of [...(manifest.sheets ?? []), ...manifest.tiles.map(tile => tile.src)]) {
      if (!src || images.current.has(src)) continue;
      const image = new Image();
      image.decoding = "async";
      image.onload = () => setLoaded(count => count + 1);
      image.src = src;
      images.current.set(src, image);
    }
  }, [manifest.sheets, manifest.tiles]);
  /** Where a photo's small picture is: its own file, or its place on its sheet; null until that has loaded. */
  const pictureOf = useCallback((tile: MosaicTile, pixels: number) => {
    // Zoomed in: the sharpest copy that is here, until then the small one.
    if (pixels > SHEET_TILE_PX) for (const size of ["besar", "kecil"] as const) {
      const image = sharp.current[size].get(tile.id);
      if (!image?.complete || !image.naturalWidth) continue;
      const side = Math.min(image.naturalWidth, image.naturalHeight);
      return { image, x: (image.naturalWidth - side) / 2, y: (image.naturalHeight - side) / 2, side };
    }
    const own = tile.src ? images.current.get(tile.src) : undefined;
    if (own?.complete && own.naturalWidth) {
      const side = Math.min(own.naturalWidth, own.naturalHeight);
      return { image: own, x: (own.naturalWidth - side) / 2, y: (own.naturalHeight - side) / 2, side };
    }
    const sheet = tile.seq === undefined ? null : manifest.sheets?.[sheetOf(tile.seq)];
    const image = sheet ? images.current.get(sheet) : undefined;
    // While a sheet that gained a photo is on its way, the photo waits: its cell is drawn as loading.
    return image?.complete && image.naturalWidth && tile.seq !== undefined ? { image, ...sheetSpot(tile.seq), side: SHEET_TILE_PX } : null;
  }, [manifest.sheets]);

  const width = size.width * zoom, height = size.height * zoom;
  // A margin of 2 around the grid inside the box .
  const geometry = useMemo(() => {
    const inner = gridGeometry({ width: Math.max(1, width - 2 * PAD), height: Math.max(1, height - 2 * PAD) }, manifest.columns, manifest.rows, gapAt(zoom));
    return { ...inner, left: inner.left + PAD, top: inner.top + PAD };
  }, [width, height, manifest.columns, manifest.rows, zoom]);
  const cellAt = useCallback((cell: number) => {
    const gap = gapAt(zoom);
    const column = cell % manifest.columns, row = Math.floor(cell / manifest.columns);
    return { x: geometry.left + column * (geometry.cell + gap), y: geometry.top + row * (geometry.cell + gap) };
  }, [geometry, manifest.columns, zoom]);

  /** The part of the mosaic on the screen. */
  const inView = useCallback(() => {
    const view = { left: box.current?.scrollLeft ?? 0, top: box.current?.scrollTop ?? 0, width: size.width, height: size.height };
    return { view, ...cellsInView(view, { left: geometry.left, top: geometry.top, pitch: geometry.cell + gapAt(zoom) }, manifest.columns, manifest.rows) };
  }, [size, geometry, zoom, manifest.columns, manifest.rows]);

  // Draw: what is on the screen, now and at every scroll.
  useEffect(() => {
    drawNow.current = () => {
      const element = canvas.current, holder = box.current;
      if (!element || !holder || !size.width || !size.height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 3);
      const pixels = { width: Math.round(size.width * ratio), height: Math.round(size.height * ratio) };
      // Setting the size clears the canvas and is slow: only when it changed.
      if (element.width !== pixels.width) element.width = pixels.width;
      if (element.height !== pixels.height) element.height = pixels.height;
      const context = element.getContext("2d");
      if (!context) return;
      const colors = readColors(holder);
      const { view, fromColumn, toColumn, fromRow, toRow } = inView();
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, size.width, size.height);
      context.setTransform(ratio, 0, 0, ratio, -view.left * ratio, -view.top * ratio);
      // A photo of some hundred px in a cell of a few: averaged, not picked, or it glitters.
      context.imageSmoothingQuality = "high";
      const side = geometry.cell;
      const help = lightLeft(side);
      for (let row = fromRow; row <= toRow; row++) for (let column = fromColumn; column <= toColumn; column++) {
        const cell = row * manifest.columns + column;
        const { x, y } = cellAt(cell);
        const letter = manifest.cells[cell] && manifest.cells[cell] !== ".";
        const tile = tiles.get(cell);
        const picture = tile ? pictureOf(tile, side * ratio) : null;
        context.globalAlpha = 1;
        if (picture) {
          context.drawImage(picture.image, picture.x, picture.y, picture.side, picture.side, x, y, side, side);
          const light = help && tile ? help * lightFor(!!letter, tile.lum ?? 128) : 0;
          if (light > 0) { context.globalAlpha = light; context.fillStyle = letter ? SHADE : GLOW; context.fillRect(x, y, side, side); }
          continue;
        }
        // No photo (yet): a letter's cell in one soft colour, stronger while its photo loads; around them a very faint grid.
        context.globalAlpha = letter ? 1 : 0.3;
        context.fillStyle = letter ? (tile ? colors.loading : colors.letter) : colors.outline;
        context.fillRect(x, y, side, side);
      }
      context.globalAlpha = 1;
      if (active !== null) {
        // The keyboard ring: a double line (the focus colour, then the page behind it) so it reads on any photo.
        const { x, y } = cellAt(active);
        context.lineWidth = 3; context.strokeStyle = colors.outline; context.strokeRect(x - 1.5, y - 1.5, side + 3, side + 3);
        context.lineWidth = 2; context.strokeStyle = colors.focus; context.strokeRect(x - 1, y - 1, side + 2, side + 2);
      }
      if (mark) {
        // One's own cells: a gold ring with a soft glow (the prototype's .me). The tint goes once the photo itself is looked at.
        context.strokeStyle = colors.gold;
        context.shadowColor = colors.gold;
        context.shadowBlur = 6;
        context.lineWidth = Math.max(1.5, Math.min(3, side / 5));
        for (const cell of mine) { const { x, y } = cellAt(cell); if (help > 0) { context.fillStyle = colors.goldSoft; context.fillRect(x, y, side, side); } context.strokeRect(x - 0.5, y - 0.5, side + 1, side + 1); }
        context.shadowBlur = 0;
      }
    };
    requestDraw();
  });
  useEffect(() => () => { cancelAnimationFrame(frame.current); window.clearTimeout(settle.current); }, []);

  // Zoomed in and standing still: the photos in view are fetched sharp (small copies, or large ones when only a few are left).
  const fetchSharp = useCallback(() => {
    window.clearTimeout(settle.current);
    if (zoom <= 1 || !size.width) return;
    settle.current = window.setTimeout(() => {
      const { fromColumn, toColumn, fromRow, toRow } = inView();
      const seen: MosaicTile[] = [];
      for (let row = fromRow; row <= toRow; row++) for (let column = fromColumn; column <= toColumn; column++) { const tile = tiles.get(row * manifest.columns + column); if (tile) seen.push(tile); }
      const wanted = sharpnessFor(geometry.cell, Math.min(window.devicePixelRatio || 1, 3), (toColumn - fromColumn + 1) * (toRow - fromRow + 1));
      if (wanted === "lembar") return;
      const kept = sharp.current[wanted];
      for (const tile of seen) {
        const had = kept.get(tile.id);
        // Seen again: to the end of the list, the last to be let go.
        if (had) { kept.delete(tile.id); kept.set(tile.id, had); continue; }
        const src = sharpAddress(tile, wanted);
        if (!src) continue;
        const image = new Image();
        image.decoding = "async";
        image.onload = requestDraw;
        image.src = src;
        kept.set(tile.id, image);
      }
      while (kept.size > KEEP[wanted]) kept.delete(kept.keys().next().value!);
    }, SETTLE_MS);
  }, [zoom, size.width, inView, tiles, manifest.columns, geometry.cell, requestDraw]);
  useEffect(() => { fetchSharp(); }, [fetchSharp]);

  // The zoom changed: the point under the fingers (or the middle of the view) stays where it is.
  const drawnZoom = useRef(zoom);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element || drawnZoom.current === zoom) return;
    drawnZoom.current = zoom;
    const keep = anchor.current;
    anchor.current = null;
    if (keep) { element.scrollLeft = keep.atX * width - keep.x; element.scrollTop = keep.atY * height - keep.y; }
  }, [zoom, width, height]);
  /** Zooms, keeping the point at (x, y) of the view in its place; without one the middle, or the cell in question when starting from the whole. */
  function zoomTo(next: number, point?: { x: number; y: number }) {
    const element = box.current;
    const to = Math.min(most, Math.max(1, next));
    if (element && width && height && to !== zoom) {
      const cell = !point && zoom === 1 ? active ?? focus ?? (mark ? mine[0] ?? null : null) : null;
      const middle = { x: element.clientWidth / 2, y: element.clientHeight / 2 };
      if (cell !== null) { const { x, y } = cellAt(cell); anchor.current = { ...middle, atX: (x + geometry.cell / 2) / width, atY: (y + geometry.cell / 2) / height }; }
      else { const at = point ?? middle; anchor.current = { ...at, atX: (element.scrollLeft + at.x) / width, atY: (element.scrollTop + at.y) / height }; }
    }
    onZoom(to);
  }

  // One's own photo was chosen (or marked) while zoomed in: it comes to the middle. Only then: a pinch moves nothing by itself.
  const shown = useRef("");
  useEffect(() => {
    const element = box.current;
    const wish = `${focus}:${mark}`;
    if (shown.current === wish) return;
    shown.current = wish;
    if (!element || zoom <= 1) return;
    const cells = focus !== null ? [focus] : mark ? mine.slice(0, 1) : [];
    const bounds = cellBounds(cells, manifest.columns);
    if (!bounds) return;
    const first = cellAt(bounds.left + bounds.top * manifest.columns), lastCell = cellAt(bounds.right + bounds.bottom * manifest.columns);
    const centreX = (first.x + lastCell.x + geometry.cell) / 2, centreY = (first.y + lastCell.y + geometry.cell) / 2;
    element.scrollTo({ left: centreX - element.clientWidth / 2, top: centreY - element.clientHeight / 2, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [zoom, focus, mark, mine, manifest.columns, cellAt, geometry.cell]);

  useEffect(() => () => window.clearTimeout(waiting.current), []);
  const cellsWithPhoto = useMemo(() => manifest.tiles.map(tile => tile.cell), [manifest.tiles]);

  // Focus stays on the canvas, so closing the viewer brings it back here.
  function open(tile: MosaicTile) {
    box.current?.focus({ preventScroll: true });
    onOpen?.(tile);
  }

  // The keyboard ring follows the cell into view while zoomed.
  useEffect(() => {
    const element = box.current;
    if (!element || zoom <= 1 || active === null) return;
    const { x, y } = cellAt(active);
    element.scrollTo({ left: x + geometry.cell / 2 - element.clientWidth / 2, top: y + geometry.cell / 2 - element.clientHeight / 2, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [active, zoom, cellAt, geometry.cell]);

  // A tap: one finger or the mouse stays put and lets go at once, on a cell with a photo (a pan or a pinch cancels it).
  function tapAt(event: ReactPointerEvent<HTMLDivElement>) {
    const start = tap.current;
    tap.current = null;
    const element = box.current, surface = inner.current;
    if (!start || start.id !== event.pointerId || !element || !surface || !onOpen) return;
    if (event.timeStamp - start.at > TAP_MAX_MS || Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_MOVE_PX) return;
    const bounds = surface.getBoundingClientRect();
    const gap = gapAt(zoom);
    const picked = tapCell({ x: event.clientX - bounds.left, y: event.clientY - bounds.top }, { left: geometry.left, top: geometry.top, cell: geometry.cell, gap }, manifest.columns, manifest.rows, cellsWithPhoto, start.touch);
    const tile = picked === null ? undefined : tiles.get(picked);
    if (!tile) return;
    // A double tap zooms: wait a moment for the second tap before opening.
    window.clearTimeout(waiting.current);
    waiting.current = window.setTimeout(() => open(tile), TAP_WAIT_MS);
  }

  // Two fingers zoom, around the point between them. Touch events, not pointers: only these can stop the browser from taking
  // two fingers for a scroll, which it then never gives back. One finger scrolls as everywhere.
  const zoomRef = useRef({ zoomTo, zoom });
  useEffect(() => { zoomRef.current = { zoomTo, zoom }; });
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let start: { apart: number; zoom: number } | null = null;
    const apart = (touches: TouchList) => Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
    const begin = (event: TouchEvent) => {
      if (event.touches.length !== 2) { start = null; return; }
      tap.current = null;
      if (event.cancelable) event.preventDefault();
      start = { apart: apart(event.touches), zoom: zoomRef.current.zoom };
    };
    const move = (event: TouchEvent) => {
      if (!start?.apart || event.touches.length !== 2) return;
      if (event.cancelable) event.preventDefault();
      const bounds = element.getBoundingClientRect();
      const [a, b] = [event.touches[0], event.touches[1]];
      zoomRef.current.zoomTo(start.zoom * (apart(event.touches) / start.apart), { x: (a.clientX + b.clientX) / 2 - bounds.left, y: (a.clientY + b.clientY) / 2 - bounds.top });
    };
    const end = (event: TouchEvent) => { if (event.touches.length < 2) start = null; };
    element.addEventListener("touchstart", begin, { passive: false });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", end);
    element.addEventListener("touchcancel", end);
    return () => { element.removeEventListener("touchstart", begin); element.removeEventListener("touchmove", move); element.removeEventListener("touchend", end); element.removeEventListener("touchcancel", end); };
  }, []);
  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const element = box.current;
    const onScrollbar = !!element && (event.nativeEvent.offsetX > element.clientWidth || event.nativeEvent.offsetY > element.clientHeight) && event.target === element;
    tap.current = event.isPrimary && !onScrollbar ? { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp, touch: event.pointerType === "touch" } : null;
  }
  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = tap.current;
    if (start && start.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) > TAP_MOVE_PX) tap.current = null;
  }
  function onPointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.type === "pointerup") tapAt(event); else tap.current = null;
  }
  function onDoubleClick(event: ReactMouseEvent<HTMLDivElement>) {
    window.clearTimeout(waiting.current);
    const bounds = event.currentTarget.getBoundingClientRect();
    if (zoom > 1) zoomTo(1); else zoomTo(DOUBLE_TAP_ZOOM, { x: event.clientX - bounds.left, y: event.clientY - bounds.top });
  }

  // Keyboard: + / − / 0 zoom (the one-finger way besides a double tap); the arrow keys scroll while zoomed.
  function onKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    const arrow = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number] | undefined>)[event.key];
    if (arrow && !event.altKey && !event.ctrlKey && !event.metaKey && cellsWithPhoto.length) {
      // Zoomed in with no ring yet, the arrows scroll the canvas as they always did.
      if (active === null && zoom > 1) return;
      event.preventDefault();
      const from = active ?? [...cellsWithPhoto].sort((a, b) => a - b)[0];
      setActive(active === null ? from : moveCell(from, arrow, manifest.columns, cellsWithPhoto) ?? from);
      return;
    }
    if ((event.key === "Enter" || event.key === " ") && onOpen && cellsWithPhoto.length) {
      event.preventDefault();
      const cell = active ?? [...cellsWithPhoto].sort((a, b) => a - b)[0];
      setActive(cell);
      const tile = tiles.get(cell);
      if (active !== null && tile) open(tile);
      return;
    }
    if (event.key === "Escape" && active !== null) { setActive(null); return; }
    if (event.key === "+" || event.key === "=") zoomTo(zoomStep(zoom, 1, most));
    else if (event.key === "-") zoomTo(zoomStep(zoom, -1, most));
    else if (event.key === "0") zoomTo(1);
  }

  const tags = mark && zoom > 1 ? mine.map((cell, index) => { const { x, y } = cellAt(cell); return { cell, n: index + 1, x: x + geometry.cell / 2, y }; }) : [];
  return <div className={css.wrap}>
    {/* Zoomed in, the canvas scrolls: focusable, so the arrow keys move it too (audit T-M04, WCAG 2.1.1). */}
    <div ref={box} className={css.box} data-zoomed={zoom > 1 || undefined} role="region" aria-label={t("momen.mos.canvas")} tabIndex={0} style={{ "--ratio": `${manifest.columns} / ${manifest.rows}` } as CSSProperties} aria-describedby={onOpen ? `${helpId}` : undefined} onKeyDown={onKey} onDoubleClick={onDoubleClick} onScroll={() => { requestDraw(); fetchSharp(); }}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
      <div ref={inner} className={css.inner} style={{ width: width || "100%", height: height || "100%" }}>
        <canvas ref={canvas} className={css.canvas} style={{ width: size.width || "100%", height: size.height || "100%" }} role="img" aria-label={label} />
        {tags.map(tag => <span key={tag.cell} className={css.tag} style={{ left: tag.x, top: tag.y }} aria-hidden>{tag.n}</span>)}
      </div>
    </div>
    {onOpen && <span id={helpId} className={css.sr}>{t("momen.view.canvasHelp")}</span>}
    <span className={css.sr} aria-live="polite">{active !== null ? t(tiles.has(active) ? "momen.view.cellHint" : "momen.view.cellEmpty", { where: cellLabel(manifest.cells[active], lang), n: active + 1 }) : ""}</span>
    <div className={css.zoom}>
      {zoom < most && <IconButton icon={Plus} label={t("momen.mos.zoomIn")} className={css.zoomBtn} onClick={() => zoomTo(zoomStep(zoom, 1, most))} />}
      {zoom > 1 && <IconButton icon={Minus} label={t("momen.mos.zoomOut")} className={css.zoomBtn} onClick={() => zoomTo(zoomStep(zoom, -1, most))} />}
    </div>
  </div>;
}
