"use client";

import { useSyncExternalStore } from "react";
import base from "@/components/pra-wam/pra-wam.module.css";
import css from "@/components/tv/tv.module.css";
import { RankSlide } from "@/components/tv/TvRank";
import { tvScreen } from "@/lib/pra-wam/tv";
import type { TvRank } from "@/lib/pra-wam/tv-rank";

const onResize = (notify: () => void) => { window.addEventListener("resize", notify); return () => window.removeEventListener("resize", notify); };
const size = () => `${window.innerWidth}x${window.innerHeight}`;

/** The ranking slide on a board of its own, in the app's theme, for a look at it before it is on a TV's list. */
export function RankPreview({ rank, look, mode }: { rank: TvRank; look: "dream" | "werkudara"; mode: "dark" | "light" }) {
  const [width, height] = useSyncExternalStore(onResize, size, () => "1920x1080").split("x").map(Number);
  const screen = tvScreen(width, height);
  return <div data-wam-look={look} data-wam-theme={mode} style={{ display: "contents" }}><div className={base.app}>
    <main className={css.board} data-orientation={screen.wide ? "mendatar" : "tegak"}><RankSlide rank={rank} /></main>
  </div></div>;
}
