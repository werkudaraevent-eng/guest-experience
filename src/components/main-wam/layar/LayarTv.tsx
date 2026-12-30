"use client";

import { TeamPhotosProvider } from "@/components/main-wam/ui";
import { AWARD_SCREEN } from "@/lib/main-wam/award-night";
import type { TvView } from "@/lib/main-wam/layar";
import { AwardTv } from "./AwardTv";
import { GtsTv } from "./GtsTv";
import { KaraokeTv } from "./KaraokeTv";
import { BingoTv, WahanaTv } from "./PhotoTv";
import { RecapTv } from "./RecapTv";
import { AWARD_POLL_MS, KARAOKE_POLL_MS, TV_POLL_MS, useLayar, useSecondsLeft } from "./useLayar";
import css from "./tv.module.css";
import { VoteTv } from "./VoteTv";

/** When the countdown on a screen ends; null when it has none. */
export function endOf(view: TvView): string | null {
  if (view.game === "guess-the-spot") return view.phase === "jalan" ? view.closesAt : null;
  if (view.game === "vote") return view.stage === "buka" ? view.closesAt : null;
  if (view.game === "wahana") return view.phase === "jalan" ? view.endsAt : null;
  if (view.game === "night-bingo") return view.phase === "jalan" && !view.gate ? view.endsAt : null;
  return null;
}

/** One big screen, kept fresh from its feed. */
export function LayarTv({ initial, feedUrl }: { initial: TvView; feedUrl: string | null }) {
  const { view, stale, clock } = useLayar(initial, feedUrl, initial.game === AWARD_SCREEN ? AWARD_POLL_MS : initial.game === "karaoke" ? KARAOKE_POLL_MS : TV_POLL_MS);
  const left = useSecondsLeft(endOf(view), view.now, clock);
  return <TeamPhotosProvider photos={view.teamPhotos}>{view.sample && <p className={css.sample}>Data contoh</p>}{screenOf(view, left, stale)}</TeamPhotosProvider>;
}

function screenOf(view: TvView, left: number | null, stale: boolean) {
  if ("closing" in view && view.closing) return <RecapTv view={view.closing} stale={stale} />;
  switch (view.game) {
    case "guess-the-spot": return <GtsTv view={view} left={left} stale={stale} />;
    case "karaoke": return <KaraokeTv view={view} stale={stale} />;
    case "night-bingo": return <BingoTv view={view} left={left} stale={stale} />;
    case "wahana": return <WahanaTv view={view} left={left} stale={stale} />;
    case "award-night": return <AwardTv view={view} stale={stale} />;
    case "vote": return <VoteTv key={`${view.title}|${view.stage === "hasil"}`} view={view} left={left} stale={stale} />;
  }
}
