"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CloudWord } from "@/lib/up/words";
import css from "./wishing.module.css";

/** The cloud's colours: the key visual's golds and creams, with a warm rose and amber so neighbours differ. */
const COLOURS = ["#f3d79c", "#f8ead2", "#d9a95b", "#eaa9a3", "#c9925e", "#fbe9c4", "#d8b0a0"];
type Placed = { word: string; count: number; x: number; y: number; size: number; upright: boolean; colour: string };

const hash = (text: string) => { let value = 0; for (const char of text) value = (value * 31 + char.charCodeAt(0)) | 0; return Math.abs(value); };

/**
 * The words the wishes share, laid on a spiral from the middle out (11 Dec 2026): the most written word largest at the
 * centre, about one in three standing upright, none overlapping, all inside the area. Sizes come down until they fit.
 */
export function layCloud(words: readonly CloudWord[], width: number, height: number, measure: (word: string, size: number) => number): Placed[] {
  if (!words.length || width < 40 || height < 40) return [];
  const most = words[0].count, least = words[words.length - 1].count;
  const boxes: { x: number; y: number; w: number; h: number }[] = [];
  for (let scale = 1; scale > .3; scale *= .86) {
    boxes.length = 0;
    const placed: Placed[] = [];
    const top = Math.min(height * .24, width * .16) * scale, bottom = Math.max(14, top * .2);
    for (const [index, { word, count }] of words.entries()) {
      const share = most === least ? .55 : Math.sqrt((count - least) / (most - least));
      const size = Math.round(bottom + (top - bottom) * share);
      const upright = index > 0 && hash(word) % 3 === 0;
      const long = measure(word, size) + size * .12, tall = size * 1.02;
      const w = upright ? tall : long, h = upright ? long : tall;
      let spot: { x: number; y: number } | null = null;
      for (let t = 0; t < 600 && !spot; t += .12) {
        const r = t * Math.min(width, height) * .012;
        const x = width / 2 + r * Math.cos(t) * (width / height) - w / 2, y = height / 2 + r * Math.sin(t) - h / 2;
        if (x < 0 || y < 0 || x + w > width || y + h > height) { if (r > Math.max(width, height)) break; continue; }
        if (boxes.every(box => x + w <= box.x || box.x + box.w <= x || y + h <= box.y || box.y + box.h <= y)) spot = { x, y };
      }
      if (!spot) { if (index === 0) break; continue; }
      boxes.push({ ...spot, w, h });
      placed.push({ word, count, x: spot.x + w / 2, y: spot.y + h / 2, size, upright, colour: index === 0 ? COLOURS[0] : COLOURS[hash(word) % COLOURS.length] });
    }
    // Good enough when the first word and nearly all the others found a place.
    if (placed.length && placed[0].word === words[0].word && placed.length >= Math.min(words.length, Math.ceil(words.length * .9))) return placed;
    if (scale * .86 <= .3) return placed;
  }
  return [];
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
  const placed = useMemo(() => {
    if (!size.width || !size.family) return [];
    const context = document.createElement("canvas").getContext("2d");
    if (!context) return [];
    const measure = (word: string, px: number) => { context.font = `800 ${px}px ${size.family}`; return context.measureText(word).width; };
    return layCloud(words, size.width, size.height, measure);
  }, [words, size]);
  return <div className={css.cloud}>
    <p className={css.cloudLabel}>Kata yang paling sering dituliskan · {wishes} harapan</p>
    <div ref={box} className={css.cloudBox} role="img" aria-label={`Kata terbanyak: ${words.slice(0, 10).map(item => item.word).join(", ")}`}>
      {placed.map((item, index) => <span key={item.word} className={css.cloudWord} data-top={index === 0 || undefined}
        style={{ left: item.x, top: item.y, fontSize: item.size, color: item.colour, transform: `translate(-50%, -50%)${item.upright ? " rotate(-90deg)" : ""}`, animationDelay: `${Math.min(index, 40) * 45}ms` }}>
        {item.word}
      </span>)}
    </div>
  </div>;
}
