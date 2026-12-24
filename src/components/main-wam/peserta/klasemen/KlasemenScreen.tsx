"use client";

import { useState } from "react";
import { ChevronRight, Lock, Trophy } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Avatar, Banner, cx, EmptyState, GroupBadge, List, ListRow, Pill, Sheet } from "@/components/main-wam/ui";
import { noScoresYet, sortStandings, standingTotal, type GroupStanding } from "@/lib/main-wam/klasemen";
import css from "../v2.module.css";
import own from "./klasemen.module.css";

type Member = GroupStanding["members"][number];

/** A kelompok's people by name (nama panggilan), for its sheet. */
export const membersByName = (members: readonly Member[]): Member[] =>
  [...members].sort((a, b) => a.name.localeCompare(b.name, "id", { sensitivity: "base" }) || a.id.localeCompare(b.id));

/**
 * Klasemen WAM & Rapor Kelompokku (FigCraft B4.6). A kelompok row opens a sheet with its members only:
 * photo, name and department (owner, 24 Dec 2026). No points per person, no roles, no MBTI there.
 * `photos` is id → profile photo address, read on the server with the page.
 */
export function KlasemenScreen({ canPeek, revealed, groups, myGroupId, photos = {} }: { canPeek: boolean; revealed: boolean; groups: GroupStanding[]; myGroupId: string | null; photos?: Record<string, string> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const showTable = revealed || canPeek;
  const sorted = sortStandings(groups);
  const myGroup = groups.find(group => group.id === myGroupId) ?? null;
  const opened = groups.find(group => group.id === openId) ?? null;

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
            <button key={g.id} type="button" className={cx(css.row, own.rowButton)} aria-haspopup="dialog" onClick={() => setOpenId(g.id)}>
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
              <ChevronRight aria-hidden className={own.chevron} />
            </button>
          ))}
        </div>
      </div>

      <Sheet open={!!opened} onClose={() => setOpenId(null)} title={opened?.name ?? ""} subtitle={opened ? `Kelompok ${opened.number} · ${opened.members.length} anggota` : undefined} flush>
        {opened && (opened.members.length > 0
          ? <List as="ul" plain label={`Anggota ${opened.name}`}>
              {membersByName(opened.members).map(member => (
                <li key={member.id}>
                  <ListRow leading={<Avatar name={member.name} photo={photos[member.id] ?? null} size={40} />} title={member.name} sub={member.department || undefined} />
                </li>
              ))}
            </List>
          : <p className={own.empty}>Anggota kelompok ini belum diisi panitia.</p>)}
      </Sheet>
    </ScreenContent>
  );
}
