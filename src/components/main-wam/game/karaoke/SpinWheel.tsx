"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { cx, TeamImage } from "@/components/main-wam/ui";
import { WHEEL_MS, wheelAt, wheelTurn, type WheelState } from "@/lib/main-wam/karaoke";
import css from "./spin-wheel.module.css";

export type WheelTeam = { name: string; number: number | null };

/** Where the wheel for `count` kelompok stands, from `ago` ms after the shuffle on: moves along by itself. */
export function useWheel(ago: number, count: number): WheelState {
  const [start] = useState(() => Date.now() - ago);
  const [state, setState] = useState(() => wheelAt(ago, count));
  useEffect(() => {
    if (state.left === null) return;
    // A little past the change, so a timer that fires early does not land before it.
    const timer = window.setTimeout(() => setState(wheelAt(Date.now() - start, count)), state.left + 10);
    return () => window.clearTimeout(timer);
  }, [state, start, count]);
  return state;
}

const PLACES = ["pertama", "kedua", "ketiga", "keempat", "kelima", "keenam", "ketujuh", "kedelapan", "kesembilan", "kesepuluh"];
const placeName = (place: number) => PLACES[place - 1] ?? `ke-${place}`;
/** The line beside the wheel: whose place is being drawn, then who got it. */
export function wheelLine(state: WheelState, order: readonly WheelTeam[]): { title: string; text: string } {
  if (state.phase === "henti") return { title: order[state.told - 1].name, text: `Tampil ${placeName(state.told)}` };
  return { title: state.phase === "siap" ? "Siap diputar" : "Siapa berikutnya?", text: `Untuk tampil ${placeName(state.told + 1)}` };
}

const point = (degrees: number, radius: number) => {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
};

/**
 * The wheel itself: the kelompok still without a place, one slice each in the order of their numbers, so it tells nothing
 * about the new order. The slice under the pointer turns red when it stops. Sized by its box.
 */
export function SpinWheel({ order, state, seed }: { order: readonly WheelTeam[]; state: WheelState; seed: number }) {
  const place = state.phase === "henti" ? state.told - 1 : state.told;
  const pool = order.slice(place).sort((a, b) => (a.number ?? 99) - (b.number ?? 99) || a.name.localeCompare(b.name));
  const slice = 360 / pool.length;
  const target = pool.indexOf(order[place]);
  const stopped = state.phase === "henti";
  const style = { "--turn": `${wheelTurn(target, pool.length, seed)}deg`, "--spin": `${WHEEL_MS.spin}ms`, "--into": `${state.phase === "putar" ? -Math.round(state.into) : 0}ms` } as CSSProperties;
  return (
    <div className={css.box} aria-hidden="true">
      <div key={place} className={cx(css.disc, state.phase === "putar" && css.turning, stopped && css.stopped)} style={style} data-roda={state.phase}>
        <svg className={css.slices} viewBox="-100 -100 200 200">
          {pool.map((team, i) => (
            <path key={team.name} className={cx(css.slice, i % 2 === 1 && css.sliceAlt, stopped && i === target && css.sliceWon)}
              d={`M0 0 L${point((i - 0.5) * slice, 99)} A99 99 0 ${slice > 180 ? 1 : 0} 1 ${point((i + 0.5) * slice, 99)} Z`} />
          ))}
        </svg>
        {pool.map((team, i) => (
          <span key={team.name} className={cx(css.label, stopped && i === target && css.labelWon)} style={{ "--at": `${i * slice}deg` } as CSSProperties}>
            <b className={cx(team.name.length > 9 && css.long)}>{team.name}</b>
            {team.number !== null && <span className={css.face}><TeamImage number={team.number} /></span>}
          </span>
        ))}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small file, shown as it is */}
      <span className={css.hub}><img src="/wam/kv/pegasus-putih.webp" width={419} height={477} alt="" /></span>
      <span className={css.pointer} />
    </div>
  );
}
