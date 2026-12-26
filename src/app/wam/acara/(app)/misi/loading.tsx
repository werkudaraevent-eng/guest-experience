"use client";

import { useT } from "@/components/main-wam/i18n";
import { ScreenContent, ScreenLoading, Stack } from "@/components/main-wam/shell";
import { Skeleton, SkeletonGroup } from "@/components/main-wam/ui";

/** Misi while it loads: the tabs, the points and the list. */
export default function Loading() {
  const t = useT();
  return <ScreenLoading><ScreenContent>
    <SkeletonGroup label={t("misi.loading")}>
      <Stack>
        <Skeleton shape="block" height={44} />
        <Skeleton shape="block" height={112} />
        <Skeleton shape="card" height={360} />
      </Stack>
    </SkeletonGroup>
  </ScreenContent></ScreenLoading>;
}
