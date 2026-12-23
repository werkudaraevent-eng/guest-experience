"use client";

import { Lock, Trophy } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, EmptyState, GroupBadge, Pill } from "@/components/main-wam/ui";
import { noScoresYet, sortStandings, standingTotal, type GroupStanding } from "@/lib/main-wam/klasemen";
import css from "../v2.module.css";

/** Klasemen WAM & Rapor Kelompokku (FigCraft B4.6). */
export function KlasemenScreen({ canPeek, revealed, groups, myGroupId }: { canPeek: boolean; revealed: boolean; groups: GroupStanding[]; myGroupId: string | null }) {
  const showTable = revealed || canPeek;
  const sorted = sortStandings(groups);
  const myGroup = groups.find(group => group.id === myGroupId) ?? null;

  if (!showTable) {
    return (
      <ScreenContent>
        <EmptyState icon={<Lock />} title="Klasemen terkunci">
          Peringkat antar kelompok dibuka di Award Night, Kamis 7 Januari 2027 pukul 18.00 WIB.
        </EmptyState>
      </ScreenContent>
    );
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        {!revealed && canPeek && (
          <Banner tone="warning" icon={<Trophy />} title="Hanya untuk BOD dan Panitia">
            Angka sementara sebelum skor final dikunci di Award Night.
          </Banner>
        )}

        {myGroup && (
        <section className={css.heroCard}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <span className={css.kicker}>RAPOR KELOMPOKKU</span>
            <Pill>{myGroup.name}</Pill>
          </div>
          <div className={css.grid2}>
            <div className={css.statBox}><span className={css.statLabel}>Guess the Spot</span><span className={css.statValue}>{myGroup.scores.gts}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Karaoke Battle</span><span className={css.statValue}>{myGroup.scores.karaoke}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Night Bingo</span><span className={css.statValue}>{myGroup.scores.bingo}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Wahana</span><span className={css.statValue}>{myGroup.scores.wahana}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Misi</span><span className={css.statValue}>{myGroup.scores.misi}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Momen</span><span className={css.statValue}>{myGroup.scores.momen}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Jejak karbon</span><span className={css.statValue}>{myGroup.scores.karbon}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Total</span><span className={css.statValue}>{standingTotal(myGroup)}</span></div>
          </div>
        </section>
        )}

        {groups.length > 0 && noScoresYet(groups) && <Banner tone="info" icon={<Trophy />} title="Belum ada poin">Poin kelompok mulai terisi saat game dan misi berjalan, 5 sampai 8 Januari 2027.</Banner>}
        {groups.length === 0 && <EmptyState icon={<Trophy />} title="Kelompok belum diumumkan">Klasemen tampil setelah panitia mengumumkan kelompok.</EmptyState>}
        {groups.length > 0 && <h2 className={css.kicker}>KLASEMEN {groups.length} KELOMPOK</h2>}
        <div className={css.stack}>
          {sorted.map((g, idx) => (
            <div key={g.id} className={css.row}>
              <span className={css.medNum}>{idx + 1}</span>
              <GroupBadge number={g.number} size="s" label={`Kelompok ${g.number}`} />
              <div className={css.rowText}>
                <span className={css.rowTitle}>{g.name}</span>
                <span className={css.rowSub}>
                  Spot {g.scores.gts} · Karaoke {g.scores.karaoke} · Bingo {g.scores.bingo} · Wahana {g.scores.wahana} · Misi {g.scores.misi} · Momen {g.scores.momen} · Karbon {g.scores.karbon}
                  {g.scores.adjustment ? ` · Tambahan panitia ${g.scores.adjustment}` : ""}
                </span>
              </div>
              <span className={css.rowEnd}>{standingTotal(g).toLocaleString("id-ID")}</span>
            </div>
          ))}
        </div>
      </div>
    </ScreenContent>
  );
}
