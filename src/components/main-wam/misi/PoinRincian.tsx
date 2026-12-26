"use client";

import Link from "next/link";
import { ChevronRight, CircleHelp, History } from "lucide-react";
import { Card, EyebrowLabel, IconButton, Pill } from "@/components/main-wam/ui";
import type { MisiView } from "@/lib/main-wam/misi/missions";
import { mainWamPath } from "@/lib/routes";
import { useNum } from "./MisiParts";
import css from "./poin-rincian.module.css";

/*
 * Rincian poin Misi (prototipe "Rincian poin dan peran tim", layar A dan B, 23 Des 2026): how the team's
 * points and the person's own points are made, under the hero of each tab. Misi kelompok count once for
 * the team and reach each member as an even share; a Misi mandiri stays whole with the person who did it
 * and counts for the team in its members' average. Mode demo shows sample figures marked "Contoh angka".
 */

/** Mode demo's figures: OPUS's 320 points of the sample, 10 members. */
export const SAMPLE_POIN = { team: "OPUS", kelompok: 180, mandiri: 140, members: 10, share: 18, mine: 60 } as const;

type Figures = { team: string | null; kelompok: number; mandiri: number; members: number; share: number; mine: number; sample: boolean };

/** The figures of the page, or the sample's; null parts are hidden. */
export function poinFigures(view: MisiView, sample: boolean): Figures {
  if (sample) return { ...SAMPLE_POIN, sample: true };
  return {
    team: view.group?.name ?? null,
    kelompok: view.groupPoints?.kelompok ?? 0,
    mandiri: view.groupPoints?.mandiri ?? 0,
    members: view.memberCount ?? 0,
    share: view.groupShare ?? 0,
    mine: view.misiPoints ?? 0,
    sample: false,
  };
}

function SampleMark({ on }: { on: boolean }) {
  return on ? <Pill tone="warning">Contoh angka</Pill> : null;
}

/** Rows of a breakdown and its total, as label and figure pairs. */
function Sum({ rows, total }: { rows: { label: string; value: string }[]; total: { label: string; value: string } }) {
  return <dl className={css.sum}>
    {rows.map(row => <div key={row.label} className={css.row}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
    <div className={css.total}><dt>{total.label}</dt><dd>{total.value}</dd></div>
  </dl>;
}

/** Riwayat poin: an icon at the top right of Misi (owner, 24 Dec 2026), in place of the link under the cards. */
export function HistoryAction() {
  return <IconButton variant="tonal" icon={<History />} label="Riwayat poin" href={mainWamPath.pointHistory} />;
}

/** "Cara poin dihitung" under the hero of Misi: one quiet line to the page with the numbers and the rules (owner, 24 Dec 2026). */
export function PointGuideLink() {
  return <Link href={mainWamPath.pointGuide} className={css.guideLink}><CircleHelp aria-hidden /><span>Cara poin dihitung dan poin timmu</span><ChevronRight aria-hidden /></Link>;
}

/** Tab Misi kelompok: the team's points from Misi and the person's share, in two rows, then the link to the explanation. */
export function KelompokPoin({ view, sample }: { view: MisiView; sample: boolean }) {
  const num = useNum();
  const f = poinFigures(view, sample);
  if (!f.team) return null;
  return <Card className={css.card}>
    <div className={css.head}><EyebrowLabel tone="gold" as="h2">Poin tim {f.team}</EyebrowLabel><SampleMark on={f.sample} /></div>
    <Sum rows={[{ label: "Misi kelompok dan rata-rata misi mandiri anggota", value: num(f.kelompok + f.mandiri) }]}
      total={{ label: "Bagianmu dari misi kelompok", value: num(f.share) }} />
    <PointGuideLink />
  </Card>;
}

/** Tab Misi mandiri: the person's own points from Misi, then the link to the explanation. */
export function MandiriPoin({ view, sample }: { view: MisiView; sample: boolean }) {
  const num = useNum();
  if (!sample && view.misiPoints === undefined) return null;
  const f = poinFigures(view, sample);
  return <Card className={css.card}>
    <div className={css.head}><EyebrowLabel tone="gold" as="h2">Poin pribadimu dari Misi</EyebrowLabel><SampleMark on={f.sample} /></div>
    <Sum rows={[{ label: "Misi mandiri yang berhasil", value: num(f.mine) }, { label: "Bagianmu dari misi kelompok", value: `+${num(f.share)}` }]}
      total={{ label: "Total", value: num(f.mine + f.share) }} />
    <PointGuideLink />
  </Card>;
}
