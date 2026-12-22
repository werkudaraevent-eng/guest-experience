"use client";

import { useT } from "@/components/main-wam/i18n";
import { ScreenContent, Stack } from "@/components/main-wam/shell";
import { Skeleton, SkeletonGroup } from "@/components/main-wam/ui";

/** Pilihan while it loads: the title, the chip, and the options card. */
export function ChoiceSkeleton() {
  const t = useT();
  return <ScreenContent>
    <SkeletonGroup label={t("pilihan.loading")}>
      <Stack>
        <Skeleton shape="title" width="70%" />
        <Skeleton shape="block" width={160} height={28} />
        <Skeleton shape="line" width="90%" />
        <Skeleton shape="card" height={192} />
      </Stack>
    </SkeletonGroup>
  </ScreenContent>;
}

/** Hasil pilihan (panitia) while it loads: a few result cards. */
export function ChoiceResultsSkeleton() {
  return <ScreenContent>
    <SkeletonGroup label="Memuat hasil pilihan">
      <Stack>{[0, 1, 2].map(index => <Skeleton key={index} shape="card" height={168} />)}</Stack>
    </SkeletonGroup>
  </ScreenContent>;
}
