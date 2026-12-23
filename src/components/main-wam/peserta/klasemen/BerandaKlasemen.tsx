"use client";

import { ChevronRight, Trophy } from "lucide-react";
import { Card, EyebrowLabel, GroupBadge } from "@/components/main-wam/ui";
import { sortStandings, standingTotal, type GroupStanding } from "@/lib/main-wam/klasemen";
import css from "./beranda-klasemen.module.css";

/**
 * Kartu Klasemen sementara di Beranda (Dashboard): hanya tampil saat saklar panitia aktif (`open === true`).
 * Saat dimatikan, komponen mengembalikan null sehingga peringkat benar-benar tersembunyi di Beranda.
 */
export function BerandaKlasemen({ open, groups }: { open: boolean; groups: GroupStanding[] }) {
  if (!open || groups.length === 0) return null;
  const top3 = sortStandings(groups).slice(0, 3);
  return (
    <Card as="section" href="/wam2026/klasemen" className={css.card} aria-label="Klasemen WAM 2026">
      <div className={css.head}>
        <span className={css.titleRow}>
          <Trophy aria-hidden className={css.icon} />
          <EyebrowLabel tone="gold">KLASEMEN SEMENTARA</EyebrowLabel>
        </span>
        <span className={css.link}>
          Lihat klasemen lengkap
          <ChevronRight aria-hidden />
        </span>
      </div>
      <ol className={css.list}>
        {top3.map((g, idx) => (
          <li key={g.id} className={css.item}>
            <span className={css.rank}>{idx + 1}</span>
            <GroupBadge number={g.number} size="s" label={`Kelompok ${g.number} ${g.name}`} />
            <span className={css.name}>{g.name}</span>
            <span className={css.score}>{standingTotal(g).toLocaleString("id-ID")}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
