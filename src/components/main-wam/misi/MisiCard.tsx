"use client";

import { RotateCcw, Target } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { Card, Skeleton, SkeletonGroup } from "@/components/main-wam/ui";
import { canStart, type MisiView } from "@/lib/main-wam/misi/missions";
import { mainWamPath } from "@/lib/routes";
import { HomeHead } from "../peserta/beranda/HomeHead";
import { useNum } from "./MisiParts";
import css from "./misi-card.module.css";

/** Up to this many missions each one is a segment of its own; more than that and the segments would be slivers, so it is one bar. */
const MAX_SEGMENTS = 30;

/**
 * Beranda's Misi card (module Misi, everyone but BOD): a summary of my Misi, never "the next mission".
 * My points big, my place ("Peringkat 7 dari 118"; hidden while the leaderboard is closed or I am not ranked),
 * then one segment per mission: done, being checked, still open. The words under it say the same, plus the ones
 * turned down that can be sent again, since that is something to act on. The whole card opens the Misi page.
 * No points yet: 0 and a short invitation; no mission yet: a quiet line.
 */
export function MisiCard({ view }: { view: MisiView }) {
  const t = useT();
  const num = useNum();
  if (!view.migrated) return null;
  const { total, done, pending } = view.summary;
  const again = view.items.filter(item => item.status === "rejected" && canStart(item)).length;
  const hint = !total ? t("misi.card.noneSub") : view.points <= 0 ? t("misi.card.start") : null;
  return <Card as="article" className={css.tile} href={mainWamPath.missions}>
    <HomeHead icon={<Target aria-hidden />} title={t("misi.card.title")} />
    <span className={css.main}>
      <span className={css.points}><b>{num(view.points)}</b><span>{t("misi.card.points")}</span></span>
      {view.leaderboardOpen && view.place && (
        <span className={css.place}>{t("misi.card.rank", { rank: num(view.place.rank), total: num(view.place.of) })}</span>
      )}
    </span>
    {hint && <span className={css.hint}>{hint}</span>}
    {total > 0 && <>
      <span role="progressbar" className={css.track} aria-label={t("misi.card.progressLabel")} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}
        aria-valuetext={t("misi.card.done", { done: num(done), total: num(total) })}>
        {total <= MAX_SEGMENTS
          ? Array.from({ length: total }, (_, index) => <i key={index} data-state={index < done ? "done" : index < done + pending ? "checking" : undefined} />)
          : <>
            {done > 0 && <i data-state="done" style={{ flexGrow: done }} />}
            {pending > 0 && <i data-state="checking" style={{ flexGrow: pending }} />}
            {total > done + pending && <i style={{ flexGrow: total - done - pending }} />}
          </>}
      </span>
      <span className={css.words}>
        <span className={css.word}><i data-state="done" aria-hidden />{t("misi.card.done", { done: num(done), total: num(total) })}</span>{" "}
        {pending > 0 && <><span className={css.word}><i data-state="checking" aria-hidden />{t("misi.card.checking", { n: num(pending) })}</span>{" "}</>}
        {again > 0 && <span className={css.again}><RotateCcw aria-hidden />{t("misi.card.again", { n: num(again) })}</span>}
      </span>
    </>}
  </Card>;
}

/** The card while its numbers are read (as tall as the card, so nothing jumps). */
export function MisiCardSkeleton() {
  const t = useT();
  return <SkeletonGroup label={t("misi.loading")}>
    <Card className={css.tile}>
      <Skeleton width={72} height={24} /><Skeleton shape="title" width={140} height={42} /><Skeleton shape="block" height={10} /><Skeleton width="70%" height={20} />
    </Card>
  </SkeletonGroup>;
}
