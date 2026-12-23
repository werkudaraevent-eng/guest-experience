"use client";

import { Award, Camera, HandHeart, Leaf, Target, Trophy } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent, ScreenSection } from "@/components/main-wam/shell";
import { Banner, BigNumber, Card, EmptyState, EyebrowLabel, List, ListRow } from "@/components/main-wam/ui";
import { number } from "@/lib/main-wam/i18n";
import { dayTime } from "@/lib/main-wam/peserta/format";
import type { PointHistoryRow, PointKind, PointRules } from "@/lib/main-wam/poin";
import css from "./poin.module.css";

const KIND_ICON: Record<PointKind, LucideIcon> = { misi: Target, manual: Award, momen: Camera, gratitude: HandHeart, karbon: Leaf };

/**
 * Riwayat poin (Saya → Riwayat poin, 23 Des 2026): the person's total, every row that earned it (newest first: an icon per kind,
 * what it was, "+20 poin" and when, in WIB), then "Cara dapat poin" with the numbers Admin set. Misi and points from the panitia
 * keep their own words (the mission's title, the panitia's note); the other kinds are named here, in the person's language.
 */
export function PointHistoryScreen({ rows, total, migrated, rules }: { rows: readonly PointHistoryRow[]; total: number; migrated: boolean; rules: PointRules }) {
  const t = useT();
  const { lang } = useLang();
  const points = (n: number) => (n < 0 ? t("poin.valueMinus", { n: number(lang, n) }) : t("poin.value", { n: number(lang, n) }));
  const label = (row: PointHistoryRow) => (row.kind === "misi" || row.kind === "manual" ? row.label || t(`poin.kind.${row.kind}`) : t(`poin.kind.${row.kind}`));

  return <ScreenContent>
    <div className={css.stack}>
      <Card as="section" className={css.total} aria-label={t("poin.total")}>
        <Trophy aria-hidden className={css.totalIcon} />
        <EyebrowLabel>{t("poin.total")}</EyebrowLabel>
        <BigNumber value={number(lang, total)} unit={lang === "en" ? "points" : "poin"} size="l" />
        <p className={css.note}>{t("poin.team")}</p>
      </Card>

      {!migrated && <Banner tone="warning">{t("poin.waiting")}</Banner>}

      <ScreenSection>
        <EyebrowLabel as="h2">{t("poin.list")}</EyebrowLabel>
        {rows.length
          ? <List label={t("poin.list")}>
            {rows.map(row => <ListRow key={row.id} icon={KIND_ICON[row.kind]} title={label(row)} sub={dayTime(row.at, lang)}
              value={<span className={css.plus} data-minus={row.points < 0 || undefined}>{points(row.points)}</span>} />)}
          </List>
          : <Card><EmptyState size="s" icon={Trophy} title={t("poin.empty.title")} headingLevel={3}>{t("poin.empty.text")}</EmptyState></Card>}
      </ScreenSection>

      <ScreenSection>
        <EyebrowLabel as="h2">{t("poin.how.title")}</EyebrowLabel>
        <List label={t("poin.how.title")}>
          {rules.momenPoints > 0 && <ListRow icon={Camera} title={t("poin.how.momen")} sub={rules.momenCooldownMin > 0 ? t("poin.how.momenSub", { min: number(lang, rules.momenCooldownMin) }) : undefined} value={points(rules.momenPoints)} />}
          {rules.gratitudeMax > 0 && <ListRow icon={HandHeart} title={t("poin.how.gratitude")} sub={t("poin.how.gratitudeSub")}
            value={rules.gratitudeMin === rules.gratitudeMax ? points(rules.gratitudeMax) : t("poin.how.gratitudeValue", { min: number(lang, rules.gratitudeMin), max: number(lang, rules.gratitudeMax) })} />}
          {rules.karbonPoints > 0 && <ListRow icon={Leaf} title={t("poin.how.karbon")} sub={t("poin.how.karbonSub")} value={points(rules.karbonPoints)} />}
          <ListRow icon={Target} title={t("poin.how.misi")} sub={t("poin.how.misiSub")} />
        </List>
      </ScreenSection>
    </div>
  </ScreenContent>;
}
