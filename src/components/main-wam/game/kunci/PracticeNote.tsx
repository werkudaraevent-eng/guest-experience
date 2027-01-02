"use client";

import { Banner } from "@/components/main-wam/ui";
import type { GameLock } from "@/lib/main-wam/kunci";
import { useGameWords } from "../useGameWords";
import css from "./kunci.module.css";

/** On top of a game while it is only a practice: whoever plays knows that nothing of it stays. */
export function PracticeNote({ lock }: { lock: Pick<GameLock, "game" | "practice"> }) {
  const { t } = useGameWords(lock.game);
  return lock.practice ? <div className={css.practice}><Banner tone="info" title={t("karaoke.practice")}>{t("karaoke.practice.text")}</Banner></div> : null;
}
