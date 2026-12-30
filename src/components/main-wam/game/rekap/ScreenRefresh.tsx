"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useLiveRefresh } from "@/components/main-wam/panitia/api";

/** Reads the screen again from the server while it is in front. */
export function ScreenRefresh({ every }: { every: number }) {
  const router = useRouter();
  useLiveRefresh(useCallback(() => router.refresh(), [router]), every, false);
  return null;
}
