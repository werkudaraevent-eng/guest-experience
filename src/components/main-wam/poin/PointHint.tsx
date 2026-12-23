"use client";

import { Info, Trophy } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { cx } from "@/components/main-wam/ui";
import { number, type Translate } from "@/lib/main-wam/i18n";
import type { Lang } from "@/lib/main-wam/i18n";
import { hhmm } from "@/lib/main-wam/peserta/format";
import type { PointRules } from "@/lib/main-wam/poin";
import css from "./point-hint.module.css";

/*
 * The one-line point notes on a feature (23 Des 2026): the Momen editor ("+20 poin tiap posting · bonus sampai +50 ...") and
 * Jejak karbon ("+30 poin sekali ..."). Every number comes from the rules Admin set; a part whose points are 0 is left out,
 * and nothing shows when there is nothing to earn. Caption style, wraps (never cut).
 */

/** The Momen note: the post's points (or when they come back, during the pause) and the gratitude bonus. Null: nothing to say. */
export function momenHintText(t: Translate, lang: Lang, rules: PointRules, nextAt: string | null, now: Date): string | null {
  const bonus = rules.gratitudeMax > 0;
  const max = number(lang, rules.gratitudeMax);
  if (rules.momenPoints <= 0) return bonus ? t("poin.hint.gratitudeOnly", { max }) : null;
  const pause = nextAt !== null && Number.isFinite(Date.parse(nextAt)) && Date.parse(nextAt) > now.getTime();
  if (pause) {
    const time = hhmm(nextAt, lang);
    return bonus ? t("poin.hint.momenPause", { time, max }) : t("poin.hint.momenPauseOnly", { time });
  }
  const n = number(lang, rules.momenPoints);
  return bonus ? t("poin.hint.momen", { n, max }) : t("poin.hint.momenOnly", { n });
}

export function MomenPointHint({ rules, nextAt, now, className }: { rules: PointRules; nextAt: string | null; now: Date; className?: string }) {
  const t = useT();
  const { lang } = useLang();
  const text = momenHintText(t, lang, rules, nextAt, now);
  return text ? <p className={cx(css.hint, className)} data-point-hint="momen"><Trophy aria-hidden />{text}</p> : null;
}

export function KarbonPointHint({ points, className }: { points: number; className?: string }) {
  const t = useT();
  const { lang } = useLang();
  if (points <= 0) return null;
  return <p className={cx(css.hint, className)} data-point-hint="karbon"><Trophy aria-hidden />{t("poin.hint.karbon", { n: number(lang, points) })}</p>;
}

/**
 * Navigator WAM (23 Des 2026): their photos earn no points, so the Momen editor says so in the same caption style.
 * `beranda`: the quiet line under their shortcuts on Beranda ("tampil di Momen untuk semua orang, tanpa poin").
 */
export function NavigatorPhotoHint({ where = "editor", className }: { where?: "editor" | "beranda"; className?: string }) {
  const t = useT();
  return <p className={cx(css.hint, className)} data-point-hint="navigator"><Info aria-hidden />{t(where === "beranda" ? "navigator.home.photoNote" : "navigator.photo.hint")}</p>;
}
