"use client";

import { ScreenContent } from "@/components/main-wam/shell";
import { ScreenError } from "@/components/main-wam/peserta/Live";

/** Pilihan could not be read: a friendly line and "Coba lagi". */
export default function ChoiceError({ reset }: { reset: () => void }) {
  return <ScreenContent><ScreenError reset={reset} /></ScreenContent>;
}
