"use client";

import { CloudOff, List } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { ScreenContent } from "@/components/main-wam/shell";
import { Button, EmptyState, Skeleton, SkeletonGroup } from "@/components/main-wam/ui";
import css from "./peta.module.css";

/* The map area while the base file loads (a skeleton of only the map: the chips, the list and the rest of the screen are already there) and when it failed. */

export function MapSkeleton() {
  const t = useT();
  return <div className={css.card}>
    <SkeletonGroup label={t("peta.loading")} className={css.mapState}>
      <div className={css.skeletonCircle} aria-hidden>
        <i className={css.skeletonRing1} />
        <i className={css.skeletonRing2} />
        <i className={css.skeletonRing3} />
        <Skeleton shape="circle" width={28} height={28} className={css.skeletonCenter} />
      </div>
      <span className={css.skeletonText}>{t("peta.loading")}</span>
    </SkeletonGroup>
  </div>;
}

export function MapFailed({ onList, onRetry }: { onList: () => void; onRetry: () => void }) {
  const t = useT();
  return <div className={css.card}>
    <div className={css.mapState} role="alert">
      <EmptyState icon={CloudOff} title={t("peta.failed.title")} action={<span className={css.failedActions}>
        <Button variant="primary" icon={<List />} onClick={onList}>{t("peta.failed.list")}</Button>
        <Button variant="secondary" onClick={onRetry}>{t("peta.retry")}</Button>
      </span>}>{t("peta.failed.body")}</EmptyState>
    </div>
  </div>;
}

/** The whole screen while the page loads (loading.tsx): the map's skeleton and the list's rows' place; the chips come with the page. */
export function PetaLoading() {
  return <ScreenContent><div className={css.screen}><Skeleton shape="block" height={44} /><Skeleton shape="block" height={44} /><MapSkeleton /></div></ScreenContent>;
}
