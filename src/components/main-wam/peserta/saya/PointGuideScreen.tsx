"use client";

import { Camera, Gamepad2, HandHeart, Leaf, Target, Users } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent, ScreenSection } from "@/components/main-wam/shell";
import { Card, EyebrowLabel, List, ListRow } from "@/components/main-wam/ui";
import { number } from "@/lib/main-wam/i18n";
import type { PointRules } from "@/lib/main-wam/poin";
import css from "./poin.module.css";
import sum from "@/components/main-wam/misi/poin-rincian.module.css";

/** The person's own numbers from Misi, shown first (Poin tim and the share, Misi mandiri). */
export type PointFigures = { team: string | null; teamPoints: number; share: number; mine: number };

/**
 * Cara poin dihitung (24 Des 2026), reached from Misi only: the one place that explains points, with the person's own
 * numbers on top. What earns points (the numbers Admin set), where they count (pribadi and tim), and one worked example
 * of a Misi kelompok split. Navigator WAM earn no points, so their Bantuan has no link here.
 */
export function PointGuideScreen({ rules, figures = null }: { rules: PointRules; figures?: PointFigures | null }) {
  const t = useT();
  const { lang } = useLang();
  const points = (n: number) => t("poin.value", { n: number(lang, n) });

  return <ScreenContent>
    <div className={css.stack}>
      <p className={css.lead}>{t("poin.guide.intro")}</p>

      {figures && <ScreenSection>
        <EyebrowLabel as="h2">Poinmu dari Misi</EyebrowLabel>
        <Card>
          <dl className={sum.sum}>
            {figures.team && <div className={sum.row}><dt>Poin tim {figures.team}</dt><dd>{number(lang, figures.teamPoints)}</dd></div>}
            {figures.team && <div className={sum.row}><dt>Bagianmu dari misi kelompok</dt><dd>{number(lang, figures.share)}</dd></div>}
            <div className={sum.row}><dt>Misi mandiri yang berhasil</dt><dd>{number(lang, figures.mine)}</dd></div>
            <div className={sum.total}><dt>Poin pribadimu dari Misi</dt><dd>{number(lang, figures.mine + figures.share)}</dd></div>
          </dl>
        </Card>
      </ScreenSection>}

      <ScreenSection>
        <EyebrowLabel as="h2">{t("poin.guide.earn")}</EyebrowLabel>
        <List label={t("poin.guide.earn")}>
          {rules.momenPoints > 0 && <ListRow icon={Camera} title={t("poin.how.momen")} sub={rules.momenCooldownMin > 0 ? t("poin.how.momenSub", { min: number(lang, rules.momenCooldownMin) }) : undefined} value={points(rules.momenPoints)} />}
          {rules.gratitudeMax > 0 && <ListRow icon={HandHeart} title={t("poin.how.gratitude")} sub={t("poin.how.gratitudeSub")}
            value={rules.gratitudeMin === rules.gratitudeMax ? points(rules.gratitudeMax) : t("poin.how.gratitudeValue", { min: number(lang, rules.gratitudeMin), max: number(lang, rules.gratitudeMax) })} />}
          {rules.karbonPoints > 0 && <ListRow icon={Leaf} title={t("poin.how.karbon")} sub={t("poin.how.karbonSub")} value={points(rules.karbonPoints)} />}
          <ListRow icon={Target} title={t("poin.guide.misiMandiri")} sub={t("poin.guide.misiMandiriSub")} />
          <ListRow icon={Users} title={t("poin.guide.misiKelompok")} sub={t("poin.guide.misiKelompokSub")} />
          <ListRow icon={Gamepad2} title={t("poin.guide.game")} sub={t("poin.guide.gameSub")} />
        </List>
      </ScreenSection>

      <ScreenSection>
        <EyebrowLabel as="h2">{t("poin.guide.where")}</EyebrowLabel>
        <div className={css.pair}>
          <Card className={css.where}><h3 className={css.whereTitle}>{t("poin.guide.mine")}</h3><p className={css.note}>{t("poin.guide.mineText")}</p></Card>
          <Card className={css.where}><h3 className={css.whereTitle}>{t("poin.guide.team")}</h3><p className={css.note}>{t("poin.guide.teamText")}</p></Card>
        </div>
      </ScreenSection>

      <ScreenSection>
        <EyebrowLabel as="h2">{t("poin.guide.example")}</EyebrowLabel>
        <Card className={css.where}>
          <div className={css.flow} role="group" aria-label={t("poin.guide.exampleText")}>
            <div className={css.box}><b>{number(lang, 100)}</b><span>{t("poin.guide.exampleTeam")}</span></div>
            <span className={css.op} aria-hidden>÷ {number(lang, 10)}</span>
            <div className={css.box} data-me=""><b>{number(lang, 10)}</b><span>{t("poin.guide.exampleEach")}</span></div>
          </div>
          <p className={css.note}>{t("poin.guide.exampleText")}</p>
        </Card>
      </ScreenSection>
    </div>
  </ScreenContent>;
}
