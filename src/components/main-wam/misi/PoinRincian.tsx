"use client";

import { History } from "lucide-react";
import { Card, EyebrowLabel, IconButton, Pill, Text } from "@/components/main-wam/ui";
import type { MisiView } from "@/lib/main-wam/misi/missions";
import { mainWamPath } from "@/lib/routes";
import { useNum } from "./MisiParts";
import css from "./poin-rincian.module.css";

/*
 * Rincian poin Misi (prototipe "Rincian poin dan peran tim", layar A dan B, 23 Des 2026): how the team's
 * points and the person's own points are made, under the hero of each tab. Misi kelompok count once for
 * the team and reach each member as an even share; a Misi mandiri stays whole with the person who did it
 * and also counts for the team. Mode demo shows sample figures marked "Contoh angka".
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

/** Boxes joined by + or & or =; the last one marked as the person's. */
function Flow({ boxes, ops, label }: { boxes: { value: string; text: string; me?: boolean }[]; ops: string[]; label: string }) {
  return <div className={css.flow} data-count={boxes.length} role="group" aria-label={label}>
    {boxes.flatMap((box, index) => [
      ...(index > 0 ? [<span key={`op-${index}`} className={css.op} aria-hidden>{ops[index - 1]}</span>] : []),
      <div key={box.text} className={css.box} data-me={box.me ? "" : undefined}><b>{box.value}</b><span>{box.text}</span></div>,
    ])}
  </div>;
}

/** Riwayat poin: an icon at the top right of Misi (owner, 24 Dec 2026), in place of the link under the cards. */
export function HistoryAction() {
  return <IconButton variant="tonal" icon={<History />} label="Riwayat poin" href={mainWamPath.pointHistory} />;
}

/** Tab Misi kelompok (layar A): the team's points, then the person's estimate. */
export function KelompokPoin({ view, sample }: { view: MisiView; sample: boolean }) {
  const num = useNum();
  const f = poinFigures(view, sample);
  if (!f.team) return null;
  const total = f.kelompok + f.mandiri;
  return <>
    <Card className={css.card}>
      <div className={css.head}><EyebrowLabel tone="gold" as="h2">Poin tim {f.team}</EyebrowLabel><SampleMark on={f.sample} /></div>
      <Sum rows={[{ label: "Misi kelompok yang berhasil", value: num(f.kelompok) }, { label: "Misi mandiri semua anggota", value: `+${num(f.mandiri)}` }]}
        total={{ label: "Poin tim dari Misi", value: num(total) }} />
      <Text variant="caption" color="2">Poin ini masuk ke Klasemen WAM bersama poin game.</Text>
    </Card>
    {f.members > 0 && <Card className={css.card}>
      <div className={css.head}><EyebrowLabel tone="gold" as="h2">Perkiraan poinmu dari Misi</EyebrowLabel></div>
      <Flow label={`Bagianmu ${num(f.share)} ditambah misi mandirimu ${num(f.mine)} sama dengan poin pribadimu ${num(f.share + f.mine)}`} ops={["+", "="]} boxes={[
        { value: num(f.share), text: "bagianmu dari misi kelompok" },
        { value: num(f.mine), text: "misi mandirimu" },
        { value: num(f.share + f.mine), text: "poin pribadimu", me: true },
      ]} />
      <p className={css.note}><b>Cara hitung bagianmu:</b> poin misi kelompok {num(f.kelompok)} dibagi rata ke {num(f.members)} anggota, jadi {num(f.share)} per orang. Misi mandiri tidak ikut dibagi, tetap utuh milik yang mengerjakan.</p>
    </Card>}
  </>;
}

/** Tab Misi mandiri (layar B): the person's own points, then why a Misi mandiri counts twice. */
export function MandiriPoin({ view, sample }: { view: MisiView; sample: boolean }) {
  const num = useNum();
  if (!sample && view.misiPoints === undefined) return null;
  const f = poinFigures(view, sample);
  return <>
    <Card className={css.card}>
      <div className={css.head}><EyebrowLabel tone="gold" as="h2">Poin pribadimu</EyebrowLabel><SampleMark on={f.sample} /></div>
      <Sum rows={[{ label: "Misi mandiri yang berhasil", value: num(f.mine) }, { label: "Bagianmu dari misi kelompok", value: `+${num(f.share)}` }]}
        total={{ label: "Poin pribadi dari Misi", value: num(f.mine + f.share) }} />
    </Card>
    {f.team && <Card className={css.card}>
      <div className={css.head}><EyebrowLabel tone="gold" as="h2">Poin mandiri dihitung dua kali</EyebrowLabel></div>
      <Flow label={`${num(f.mine)} poin utuh untukmu, dan ${num(f.mine)} poin ikut menambah poin tim ${f.team}`} ops={["&"]} boxes={[
        { value: num(f.mine), text: "utuh untukmu", me: true },
        { value: `+${num(f.mine)}`, text: `ikut menambah poin tim ${f.team}` },
      ]} />
      <Text variant="caption" color="2">Poin pribadimu dipakai untuk Peringkat Misi dan poin WLM.</Text>
    </Card>}
  </>;
}
