"use client";

import type { CSSProperties } from "react";
import { Trophy } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { Card, GroupBadge, SrOnly } from "@/components/main-wam/ui";
import { number } from "@/lib/main-wam/i18n";
import type { GroupStanding } from "@/lib/main-wam/klasemen";
import { raceOf, type RaceStory } from "@/lib/main-wam/klasemen-race";
import { HomeHead } from "../beranda/HomeHead";
import css from "./beranda-klasemen.module.css";

/**
 * Kartu Klasemen sementara di Beranda: hanya tampil saat saklar panitia aktif (`open === true`); saat dimatikan
 * komponen mengembalikan null sehingga peringkat benar-benar tersembunyi di Beranda.
 * One sentence first (who leads, and how far my kelompok is from the one above it), then every kelompok as a column in
 * its own colour, highest first, the column as tall as its points. Before any point there is no place and no leader.
 */
export function BerandaKlasemen({ open, groups, myGroupId = null }: { open: boolean; groups: GroupStanding[]; myGroupId?: string | null }) {
  const t = useT();
  const { lang } = useLang();
  if (!open || groups.length === 0) return null;
  const { rows, story } = raceOf(groups, myGroupId);
  const num = (value: number) => number(lang, value);
  const [title, sub] = words(story, t, num);
  return (
    <Card as="section" href="/wam2026/klasemen" className={css.card}>
      <HomeHead icon={<Trophy aria-hidden />} title={t("klasemen.card.title")} />
      <span className={css.story}><b>{title}</b>{sub && <> <span>{sub}</span></>}</span>
      <ol className={css.race} data-empty={story.kind === "none" || undefined}>
        {rows.map(row => (
          <li key={row.id} className={css.lane} data-mine={row.mine || undefined}>
            <SrOnly>{t(row.rank === null ? "klasemen.card.rowNoRank" : "klasemen.card.row", { rank: row.rank ?? 0, name: row.name, points: num(row.total) })}</SrOnly>
            <span className={css.column} aria-hidden>
              <span className={css.total}>{num(row.total)}</span>
              <i className={css.bar} data-group={Math.min(6, Math.max(1, row.number))} style={{ "--share": row.share } as CSSProperties}>{row.rank === 1 && <Trophy />}</i>
            </span>
            <GroupBadge number={row.number} size="s" className={css.face} />
            <span className={css.name} aria-hidden>{row.name}</span>
            {row.mine && <span className={css.mine}>{t("klasemen.card.mine")}</span>}
          </li>
        ))}
      </ol>
    </Card>
  );
}

function words(story: RaceStory, t: ReturnType<typeof useT>, num: (value: number) => string): [string, string | null] {
  if (story.kind === "none") return [t("klasemen.card.none"), t("klasemen.card.noneSub")];
  if (story.kind === "tied") return [
    story.names.length === 2 ? t("klasemen.card.tiedTwo", { a: story.names[0], b: story.names[1] }) : t("klasemen.card.tiedMany", { n: story.names.length }),
    t("klasemen.card.tiedSub", { points: num(story.points) }),
  ];
  if (story.kind === "chase") {
    const { name, rank, gap, above } = story.my;
    return [t("klasemen.card.my", { name, rank }), t("klasemen.card.mySub", { gap: num(gap), above })];
  }
  return [t("klasemen.card.lead", { name: story.name }), story.next ? t(story.mine ? "klasemen.card.leadMine" : "klasemen.card.leadSub", { gap: num(story.gap), next: story.next }) : null];
}
