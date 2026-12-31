"use client";

import { Trophy } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Card, EmptyState, List, ListRow, Pill } from "@/components/main-wam/ui";
import { number } from "@/lib/main-wam/i18n";
import { dayTime } from "@/lib/main-wam/peserta/format";
import type { PointHistoryRow, PointParts } from "@/lib/main-wam/poin";
import css from "./poin.module.css";

/** The kelompok's points from Misi: its Misi kelompok once, and every member's Misi mandiri. `sample`: Mode demo's figures. */
export type TeamPoints = { name: string; kelompok: number; mandiri: number; sample?: boolean };

/**
 * Rincian poin (owner, 25 Dec 2026), opened by the points on Misi: figures only. What the person's points are made of,
 * then the kelompok's points from Misi, then every row that earned the person points (newest first, in WIB). Misi and
 * points from the panitia keep their own words (the mission's title, the panitia's note); the other kinds are named
 * here, in the person's language. How points count is explained in Panduan misi.
 */
export function PointHistoryScreen({ rows, total, parts, team = null, migrated }: { rows: readonly PointHistoryRow[]; total: number; parts: PointParts; team?: TeamPoints | null; migrated: boolean }) {
  const t = useT();
  const { lang } = useLang();
  const signed = (n: number) => (n < 0 ? number(lang, n) : `+${number(lang, n)}`);
  const label = (row: PointHistoryRow) => (row.withdrawn && t(`poin.withdrawn.${row.withdrawn}`)) || ((row.kind === "misi" || row.kind === "manual") && row.label) || t(`poin.kind.${row.kind}`);

  /** Why a post earned less than usual, and whom to tell when that is wrong. */
  const why = (row: PointHistoryRow) => (row.withdrawn === "spam" || row.withdrawn === "ai" ? t("poin.withdrawn.wrong") : row.doubt ? t("poin.doubt") : null);

  return <ScreenContent className={css.page}>
    {!migrated && <Banner tone="warning">{t("poin.waiting")}</Banner>}

    <Breakdown title={t("poin.mine")} total={total} rows={[
      { label: t("poin.part.mandiri"), points: parts.mandiri },
      { label: t("poin.part.share"), points: parts.share },
      { label: t("poin.part.momen"), points: parts.momen },
      { label: t("poin.part.karbon"), points: parts.karbon },
      ...(parts.manual ? [{ label: t("poin.part.manual"), points: parts.manual }] : []),
    ]} />

    {team && <Breakdown title={t("poin.teamMisi", { team: team.name })} total={team.kelompok + team.mandiri} sample={team.sample} rows={[
      { label: t("poin.part.teamKelompok"), points: team.kelompok },
      { label: t("poin.part.teamMandiri"), points: team.mandiri },
    ]} />}

    {/* Only a share of the kelompok's points so far: there is a total but no row of one's own to list. */}
    {(rows.length > 0 || total === 0) && <section className={css.section} aria-labelledby="rincian-riwayat">
      <h2 id="rincian-riwayat" className={css.listTitle}>{t("poin.list")}</h2>
      {rows.length
        ? <List inset={16} label={t("poin.list")}>{rows.map(row => <ListRow key={row.id} title={label(row)} sub={[dayTime(row.at, lang), why(row)].filter(Boolean).join(" · ")} value={signed(row.points)} />)}</List>
        : <Card><EmptyState size="s" icon={Trophy} title={t("poin.empty.title")} headingLevel={3}>{t("poin.empty.text")}</EmptyState></Card>}
    </section>}
  </ScreenContent>;
}

/** A total and what it is made of. */
function Breakdown({ title, total, rows, sample }: { title: string; total: number; rows: { label: string; points: number }[]; sample?: boolean }) {
  const t = useT();
  const { lang } = useLang();
  return <section className={css.breakdown} aria-label={title}>
    <div className={css.breakdownHead}><h2>{title}</h2>{sample && <Pill tone="warning">{t("poin.sample")}</Pill>}</div>
    <p className={css.figure}>{number(lang, total)}</p>
    <dl>{rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{number(lang, row.points)}</dd></div>)}</dl>
  </section>;
}
