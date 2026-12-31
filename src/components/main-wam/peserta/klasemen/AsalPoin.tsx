import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { Avatar, List, ListRow } from "@/components/main-wam/ui";
import { memberShares, scoreParts, type DetailedStanding, type GroupDetail, type GroupScores, type GroupStanding, type OwnSource, type TogetherSource } from "@/lib/main-wam/klasemen";
import { EVENT_NAME } from "@/lib/main-wam/olympics-session";
import { mainWamPath } from "@/lib/routes";
import own from "./klasemen.module.css";

/*
 * Why a kelompok's total is what it is (owner, 31 Dec 2026: "tambahkan alasan kenapa point akhirnya segitu agar
 * kontribusi tiap peserta terlihat juga"). What it did together counts in full; what members do alone is added up and
 * divided by all of them. The rows always add up to the total.
 */

const whole = (value: number) => value.toLocaleString("id-ID");
/** What one person brings is often less than a point, so it keeps one decimal. */
const signed = (value: number) => `${value < 0 ? "-" : "+"}${Math.abs(value).toLocaleString("id-ID", { maximumFractionDigits: 1 })}`;

const OWN_LABELS: Record<OwnSource, string> = { gts: "Games on Board", misi: "Misi mandiri", momen: "Momen", karbon: "Jejak karbon" };
/** In the order they are played. Vote and Gelanggang have a row only once they gave points. */
const TOGETHER: [TogetherSource, string][] = [
  ["karaoke", "Werkudara Got Talent: Karaoke Night"], ["bingo", "BNS Bingo Thriller"], ["wahana", "Jatim Park Time Bank Race"],
  ["misi", "Misi kelompok"], ["vote", "Vote"], ["olympics", EVENT_NAME],
];
const ONLY_WITH_POINTS: ReadonlySet<TogetherSource> = new Set(["vote", "olympics"]);
const olympicsLink = <Link href={mainWamPath.olympicsResults} className={own.raporLink}>{EVENT_NAME}<ChevronRight aria-hidden /></Link>;

function Row({ label, sum, value }: { label: ReactNode; sum?: string; value: number }) {
  return <div className={own.raporRow}><dt>{label}{sum && <small className={own.sum}>{sum}</small>}</dt><dd>{whole(value)}</dd></div>;
}

/** The sources of a total. `earned`: only those with points (in the sheet, above the members). Without a detail (an older lock) the plain list. */
export function PointSources({ scores, detail, earned = false, id }: { scores: GroupScores; detail?: GroupDetail; earned?: boolean; id: string }) {
  if (!detail) return <PlainSources scores={scores} earned={earned} />;
  const parts = scoreParts(scores, detail);
  const together = TOGETHER.filter(([key]) => parts.together[key] !== 0 || (!earned && !ONLY_WITH_POINTS.has(key)));
  const alone = parts.own.filter(row => row.sum !== 0 || !earned);
  return <div className={own.sources}>
    {together.length > 0 && <section aria-labelledby={`${id}-bersama`}>
      <div className={own.wayHead}><h3 id={`${id}-bersama`}>Dikerjakan bersama</h3><span>Masuk utuh</span></div>
      <dl className={own.raporList}>{together.map(([key, label]) => <Row key={key} label={key === "olympics" ? olympicsLink : label} value={parts.together[key]} />)}</dl>
    </section>}
    {alone.length > 0 && <section aria-labelledby={`${id}-sendiri`}>
      <div className={own.wayHead}><h3 id={`${id}-sendiri`}>Dikerjakan sendiri</h3><span>Dibagi {detail.members} anggota</span></div>
      <dl className={own.raporList}>{alone.map(row => <Row key={row.key} label={OWN_LABELS[row.key]} sum={row.sum !== 0 ? `${whole(row.sum)} poin : ${detail.members} orang` : undefined} value={row.points} />)}</dl>
    </section>}
    {parts.adjustment !== 0 && <dl className={own.raporList}><Row label="Penyesuaian panitia" value={parts.adjustment} /></dl>}
  </div>;
}

function PlainSources({ scores, earned }: { scores: GroupScores; earned: boolean }) {
  const rows: [keyof GroupScores, ReactNode][] = [
    ["gts", OWN_LABELS.gts], ["karaoke", TOGETHER[0][1]], ["bingo", TOGETHER[1][1]], ["wahana", TOGETHER[2][1]],
    ["misi", "Misi"], ["momen", OWN_LABELS.momen], ["karbon", OWN_LABELS.karbon], ["vote", "Vote"], ["olympics", olympicsLink], ["adjustment", "Penyesuaian panitia"],
  ];
  const always = (key: keyof GroupScores) => !earned && key !== "vote" && key !== "olympics" && key !== "adjustment";
  return <dl className={own.raporList}>{rows.filter(([key]) => scores[key] !== 0 || always(key)).map(([key, label]) => <Row key={key} label={label} value={scores[key]} />)}</dl>;
}

/** The kelompok's people: with what each brought, most first, or by name only where that is not known or not shown. */
export function Members({ group, photos }: { group: DetailedStanding; photos: Record<string, string> }) {
  const shares = group.detail && memberShares(group.members, group.detail);
  const picture = (member: { id: string; name: string }) => <Avatar name={member.name} photo={photos[member.id] ?? null} size={40} />;
  if (!group.detail || !shares) return <List as="ul" plain label={`Anggota ${group.name}`}>
    {membersByName(group.members).map(member => <li key={member.id}><ListRow leading={picture(member)} title={member.name} sub={member.department || undefined} /></li>)}
  </List>;
  const value = (points: number, share: number) => <span className={own.share}><b>{signed(share)}</b><small>dari {whole(points)} poin</small></span>;
  return <>
    <div className={own.sheetPart}>
      <h3 className={own.sheetTitle}>Sumbangan anggota</h3>
      <p className={own.sheetText}>Poin yang dikumpulkan tiap orang dibagi {group.detail.members}, lalu masuk ke {group.name}. Poin yang dikerjakan bersama milik semua anggota.</p>
    </div>
    <List as="ul" plain label={`Sumbangan anggota ${group.name}`}>
      {shares.rows.map(member => <li key={member.id}><ListRow
        leading={picture(member)} title={member.name}
        sub={<>{member.department && <span className={own.line}>{member.department}</span>}{member.parts.length > 0 && <span className={own.line}>{member.parts.map(part => `${OWN_LABELS[part.key]} ${whole(part.points)}`).join(", ")}</span>}</>}
        trailing={member.points !== 0 ? value(member.points, member.share) : <span className={own.none}>Belum ada poin</span>}
      /></li>)}
      {shares.former && <li><ListRow title="Anggota yang sudah pindah" trailing={value(shares.former.points, shares.former.share)} /></li>}
    </List>
  </>;
}

/** A kelompok's people by name (nama panggilan). */
export const membersByName = (members: GroupStanding["members"]): GroupStanding["members"] =>
  [...members].sort((a, b) => a.name.localeCompare(b.name, "id", { sensitivity: "base" }) || a.id.localeCompare(b.id));
