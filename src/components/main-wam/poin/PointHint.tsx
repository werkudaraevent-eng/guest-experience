"use client";

import { Info, Trophy } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { cx } from "@/components/main-wam/ui";
import { number, type Translate } from "@/lib/main-wam/i18n";
import type { Lang } from "@/lib/main-wam/i18n";
import { hhmm } from "@/lib/main-wam/peserta/format";
import { facePoints, type PointRules } from "@/lib/main-wam/poin";
import css from "./point-hint.module.css";

/*
 * The one-line point notes on a feature (23 Des 2026): the Momen editor ("+20 poin tiap posting · bonus sampai +50 ...") and
 * Jejak karbon ("+30 poin sekali ..."). Every number comes from the rules Admin set; a part whose points are 0 is left out,
 * and nothing shows when there is nothing to earn. Caption style, wraps (never cut).
 */

/** The Momen note: the post's points (or when they come back, during the pause) and the gratitude bonus (left out during its own pause). Null: nothing to say. */
export function momenHintText(t: Translate, lang: Lang, rules: PointRules, nextAt: string | null, now: Date, bonusNextAt: string | null = null): string | null {
  const ahead = (at: string | null): at is string => at !== null && Number.isFinite(Date.parse(at)) && Date.parse(at) > now.getTime();
  const bonus = rules.gratitudeMax > 0 && !ahead(bonusNextAt);
  const max = number(lang, rules.gratitudeMax);
  if (rules.momenPoints <= 0) return bonus ? t("poin.hint.gratitudeOnly", { max }) : null;
  if (ahead(nextAt)) {
    const time = hhmm(nextAt, lang);
    return bonus ? t("poin.hint.momenPause", { time, max }) : t("poin.hint.momenPauseOnly", { time });
  }
  const n = number(lang, rules.momenPoints);
  if (facePoints(rules) > rules.momenPoints) {
    const face = number(lang, facePoints(rules));
    return bonus ? t("poin.hint.momenFace", { n, face, max }) : t("poin.hint.momenFaceOnly", { n, face });
  }
  return bonus ? t("poin.hint.momen", { n, max }) : t("poin.hint.momenOnly", { n });
}

export function MomenPointHint({ rules, nextAt, bonusNextAt = null, now, className }: { rules: PointRules; nextAt: string | null; bonusNextAt?: string | null; now: Date; className?: string }) {
  const t = useT();
  const { lang } = useLang();
  const text = momenHintText(t, lang, rules, nextAt, now, bonusNextAt);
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
