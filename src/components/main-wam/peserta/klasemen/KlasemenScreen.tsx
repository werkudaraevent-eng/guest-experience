"use client";

import { Lock, Trophy } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, EmptyState, GroupBadge, Pill } from "@/components/main-wam/ui";
import { SAMPLE_GROUPS_V2, groupTotalScore } from "@/lib/main-wam/sample-v2";
import css from "../v2.module.css";

/** Klasemen WAM & Rapor Kelompokku (FigCraft B4.6). */
export function KlasemenScreen({ canPeek, revealed }: { canPeek: boolean; revealed: boolean }) {
  const showTable = revealed || canPeek;
  const sorted = [...SAMPLE_GROUPS_V2].sort((a, b) => groupTotalScore(b) - groupTotalScore(a));
  const myGroup = SAMPLE_GROUPS_V2[0];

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
            Angka sementara dari data contoh sebelum skor final dikunci di Award Night.
          </Banner>
        )}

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
            <div className={css.statBox}><span className={css.statLabel}>Misi kelompok</span><span className={css.statValue}>{myGroup.scores.misi}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Total</span><span className={css.statValue}>{groupTotalScore(myGroup)}</span></div>
          </div>
        </section>

        <h2 className={css.kicker}>KLASEMEN 6 KELOMPOK</h2>
        <div className={css.stack}>
          {sorted.map((g, idx) => (
            <div key={g.id} className={css.row}>
              <span className={css.medNum}>{idx + 1}</span>
              <GroupBadge number={g.number} size="s" label={`Kelompok ${g.number}`} />
              <div className={css.rowText}>
                <span className={css.rowTitle}>{g.name}</span>
                <span className={css.rowSub}>
                  Spot {g.scores.gts} · Karaoke {g.scores.karaoke} · Bingo {g.scores.bingo} · Wahana {g.scores.wahana} · Misi {g.scores.misi}
                  {g.scores.adjustment ? ` · Tambahan panitia ${g.scores.adjustment}` : ""}
                </span>
              </div>
              <span className={css.rowEnd}>{groupTotalScore(g).toLocaleString("id-ID")}</span>
            </div>
          ))}
        </div>
      </div>
    </ScreenContent>
  );
}
