"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CloudWord } from "@/lib/up/words";
import css from "./wishing.module.css";

/** The cloud's colours: the key visual's golds and creams, with a warm rose and amber so neighbours differ. */
const COLOURS = ["#f3d79c", "#f8ead2", "#d9a95b", "#eaa9a3", "#c9925e", "#9fc2b8", "#d8b0a0", "#c8b27a"];
type Placed = { word: string; count: number; x: number; y: number; size: number; upright: boolean; colour: string; fill?: boolean };

const hash = (text: string) => { let value = 0; for (const char of text) value = (value * 31 + char.charCodeAt(0)) | 0; return Math.abs(value); };

/**
 * The words the wishes share, laid on a spiral from the middle out (11 Dec 2026): the most written word largest at the
 * centre, about one in three standing upright, none overlapping, all inside the area. Sizes come down until they fit.
 */
export function layCloud(words: readonly CloudWord[], width: number, height: number, measure: (word: string, size: number) => number,
  shape?: { inside: (x: number, y: number, w: number, h: number) => boolean; cx: number; cy: number; height: number }): Placed[] {
  if (!words.length || width < 40 || height < 40) return [];
  const cx = shape?.cx ?? width / 2, cy = shape?.cy ?? height / 2;
  const most = words[0].count, least = words[words.length - 1].count;
  const boxes: { x: number; y: number; w: number; h: number }[] = [];
  for (let scale = 1; scale > .3; scale *= .86) {
    boxes.length = 0;
    const placed: Placed[] = [];
    const top = (shape ? Math.max(32, shape.height * .16) : Math.min(height * .24, width * .16)) * scale, bottom = Math.max(shape ? 16 : 14, top * .24);
    for (const [index, { word, count }] of words.entries()) {
      const share = most === least ? .55 : Math.sqrt((count - least) / (most - least));
      const size = Math.round(bottom + (top - bottom) * share);
      const upright = index > 0 && hash(word) % 3 === 0;
      const long = measure(word, size) + size * .12, tall = size * 1.02;
      const w = upright ? tall : long, h = upright ? long : tall;
      let spot: { x: number; y: number } | null = null;
      for (let t = 0; t < 900 && !spot; t += .1) {
        const r = t * Math.min(width, height) * .008;
        const x = cx + r * Math.cos(t) * (shape ? 1 : width / height) - w / 2, y = cy + r * Math.sin(t) - h / 2;
        if (x < 0 || y < 0 || x + w > width || y + h > height) { if (r > Math.max(width, height)) break; continue; }
        if (shape && !shape.inside(x, y, w, h)) continue;
        if (boxes.every(box => x + w <= box.x || box.x + box.w <= x || y + h <= box.y || box.y + box.h <= y)) spot = { x, y };
      }
      if (!spot) { if (index === 0) break; continue; }
      boxes.push({ ...spot, w, h });
      placed.push({ word, count, x: spot.x + w / 2, y: spot.y + h / 2, size, upright, colour: index === 0 ? COLOURS[0] : COLOURS[hash(word) % COLOURS.length] });
    }
    // Good enough when the first word and nearly all the others found a place.
    const fits = placed.length && placed[0].word === words[0].word && placed.length >= Math.min(words.length, Math.ceil(words.length * (shape ? .8 : .9)));
    if (fits || scale * .86 <= .3) {
      if (shape) fillShape(placed, boxes, words, width, height, measure, shape.inside, Math.max(14, bottom * .75), Math.max(20, bottom * 1.5));
      return placed;
    }
  }
  return [];
}

/**
 * The circle filled (11 Dec 2026): after the words themselves, the same words again, smaller and quieter, in every gap left
 * in the circle, so it reads full even with a few wishes. Positions on a grid in a fixed shuffled order; the first word that fits
 * at a size from large to small takes the place.
 */
function fillShape(placed: Placed[], boxes: { x: number; y: number; w: number; h: number }[], words: readonly CloudWord[], width: number, height: number,
  measure: (word: string, size: number) => number, inside: (x: number, y: number, w: number, h: number) => boolean, least: number, most: number) {
  const cell = 4, gw = Math.ceil(width / cell), gh = Math.ceil(height / cell);
  const taken = new Uint8Array(gw * gh);
  const mark = (b: { x: number; y: number; w: number; h: number }) => {
    for (let gy = Math.max(0, Math.floor(b.y / cell)); gy < Math.min(gh, Math.ceil((b.y + b.h) / cell)); gy++)
      for (let gx = Math.max(0, Math.floor(b.x / cell)); gx < Math.min(gw, Math.ceil((b.x + b.w) / cell)); gx++) taken[gy * gw + gx] = 1;
  };
  const free = (b: { x: number; y: number; w: number; h: number }) => {
    for (let gy = Math.max(0, Math.floor(b.y / cell)); gy < Math.min(gh, Math.ceil((b.y + b.h) / cell)); gy++)
      for (let gx = Math.max(0, Math.floor(b.x / cell)); gx < Math.min(gw, Math.ceil((b.x + b.w) / cell)); gx++) if (taken[gy * gw + gx]) return false;
    return true;
  };
  boxes.forEach(mark);
  const spots: [number, number][] = [];
  for (let y = 0; y < height; y += 9) for (let x = 0; x < width; x += 9) if (inside(x, y, 1, 1)) spots.push([x, y]);
  spots.sort((a, b) => hash(`${a[0]}:${a[1]}`) - hash(`${b[0]}:${b[1]}`));
  const sizes = [most, (most + least) / 2, least].map(Math.round);
  let turn = 0;
  for (const [x, y] of spots) {
    for (const size of sizes) {
      const { word, count } = words[turn % words.length];
      const upright = hash(`${word}${x}${y}`) % 3 === 0;
      const long = measure(word, size) + size * .1, tall = size * 1.02;
      const b = { x, y, w: upright ? tall : long, h: upright ? long : tall };
      if (b.x + b.w > width || b.y + b.h > height || !inside(b.x, b.y, b.w, b.h) || !free(b)) continue;
      mark(b); turn++;
      placed.push({ word, count, x: b.x + b.w / 2, y: b.y + b.h / 2, size, upright, colour: COLOURS[hash(word + x) % COLOURS.length], fill: true });
      break;
    }
  }
}

/** The last slide of the wall: the words written most, as a cloud (11 Dec 2026). */
export function WishCloud({ words, wishes }: { words: readonly CloudWord[]; wishes: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0, family: "" });
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const read = () => {
      const { width, height } = node.getBoundingClientRect();
      setSize({ width, height, family: getComputedStyle(node).fontFamily });
    };
    read();
    void document.fonts?.ready.then(read);
    const watch = new ResizeObserver(read);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  const circle = useMemo(() => size.width ? circleShape(size.width, size.height) : null, [size.width, size.height]);
  const placed = useMemo(() => {
    if (!size.width || !size.family || !circle) return [];
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return [];
    // Each word measured once at 100 px and scaled (a TV's browser is slow: thousands of measurements would leave the slide blank).
    const widths = new Map<string, number>();
    context.font = `800 100px ${size.family}`;
    const measure = (word: string, px: number) => {
      let at100 = widths.get(word);
      if (at100 === undefined) { at100 = context.measureText(word).width; widths.set(word, at100); }
      return at100 * px / 100;
    };
    return layCloud(words, size.width, size.height, measure, circle);
  }, [words, size, circle]);
  return <div className={css.cloud}>
    <div ref={box} className={css.cloudBox} role="img" aria-label={`Kata terbanyak: ${words.slice(0, 10).map(item => item.word).join(", ")}`}>
      {placed.map((item, index) => <span key={`${item.word}-${index}`} className={css.cloudWord} data-top={index === 0 || undefined} data-fill={item.fill || undefined}
        style={{ left: item.x, top: item.y, fontSize: item.size, color: item.colour, transform: `translate(-50%, -50%)${item.upright ? " rotate(-90deg)" : ""}`, animationDelay: `${item.fill ? 900 + (index % 30) * 25 : Math.min(index, 40) * 45}ms` }}>
        {item.word}
      </span>)}
    </div>
    <p className={css.cloudLabel}>Kata yang paling sering dituliskan · {wishes} harapan</p>
  </div>;
}

/**
 * The round cloud (11 Dec 2026, like the panitia's example): a circle as tall as the screen, every word box wholly inside it.
 */
function circleShape(width: number, height: number) {
  const r = Math.min(width, height) * .5, cx = width / 2, cy = height / 2;
  const on = (x: number, y: number) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  const inside = (x: number, y: number, w: number, h: number) => on(x, y) && on(x + w, y) && on(x, y + h) && on(x + w, y + h);
  return { inside, cx, cy, height: r * 2 };
}
