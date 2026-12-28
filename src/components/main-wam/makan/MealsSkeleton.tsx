"use client";

import { useT } from "@/components/main-wam/i18n";
import { ScreenContent, Stack } from "@/components/main-wam/shell";
import { Skeleton, SkeletonGroup } from "@/components/main-wam/ui";

/** Vote menu makan while it loads: the days, the meal's facts, and the photos. */
export function MealsSkeleton() {
  const t = useT();
  return <ScreenContent>
    <SkeletonGroup label={t("makan.loading")}>
      <Stack>
        <Skeleton shape="block" height={56} />
        <Skeleton shape="title" width="70%" />
        <Skeleton shape="line" width="90%" />
        <Skeleton shape="card" height={192} />
        <Skeleton shape="card" height={56} />
      </Stack>
    </SkeletonGroup>
  </ScreenContent>;
}
