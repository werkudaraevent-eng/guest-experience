"use client";

import { ScreenContent } from "@/components/main-wam/shell";
import { ScreenError } from "@/components/main-wam/peserta/Live";

/** The menus could not be read: a friendly line and "Coba lagi". */
export default function MealsError({ reset }: { reset: () => void }) {
  return <ScreenContent><ScreenError reset={reset} /></ScreenContent>;
}
