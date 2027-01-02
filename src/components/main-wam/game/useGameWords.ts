"use client";

import { useMemo } from "react";
import { useLang } from "@/components/main-wam/i18n";
import { htmlLang, translateKnown, translator, type Lang } from "@/lib/main-wam/i18n";

/** The games whose screens speak both languages; the others are written in Indonesian, so what they share stays Indonesian with them. */
const BOTH = new Set<string>(["karaoke"]);

/** The words of a game's screen, all in one language: the person's own where the whole game has it, else Indonesian. */
export function useGameWords(game: string) {
  const mine = useLang().lang;
  const lang: Lang = BOTH.has(game) ? mine : "id";
  return useMemo(() => ({ lang, locale: lang === "en" ? "en-GB" : htmlLang(lang), t: translator(lang), known: (text: string) => translateKnown(lang, text) }), [lang]);
}
