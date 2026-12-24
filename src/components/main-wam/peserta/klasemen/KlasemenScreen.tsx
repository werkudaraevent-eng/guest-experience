"use client";

import { useState } from "react";
import { ChevronRight, Lock, Medal, Trophy } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Avatar, Banner, cx, EmptyState, GroupBadge, List, ListRow, Pill, Sheet } from "@/components/main-wam/ui";
import { noScoresYet, sortStandings, standingTotal, type GroupStanding } from "@/lib/main-wam/klasemen";
import css from "../v2.module.css";
import own from "./klasemen.module.css";

type Member = GroupStanding["members"][number];

/**
 * Standings with their place: a tie shares the place and the next one skips (1, 1, 3). While every kelompok
 * is still at 0 there is no place at all (rank null), so nobody looks first before a game is played.
 */
export function rankedStandings(groups: readonly GroupStanding[]): (GroupStanding & { rank: number | null })[] {
  const sorted = sortStandings(groups);
  if (noScoresYet(sorted)) return sorted.map(group => ({ ...group, rank: null }));
  let rank = 0;
  return sorted.map((group, index) => {
    if (index === 0 || standingTotal(group) !== standingTotal(sorted[index - 1])) rank = index + 1;
    return { ...group, rank };
  });
}

const points = (group: Pick<GroupStanding, "scores">) => standingTotal(group).toLocaleString("id-ID");

/** A kelompok's people by name (nama panggilan), for its sheet. */
export const membersByName = (members: readonly Member[]): Member[] =>
  [...members].sort((a, b) => a.name.localeCompare(b.name, "id", { sensitivity: "base" }) || a.id.localeCompare(b.id));

/**
 * Klasemen WAM & Rapor Kelompokku (FigCraft B4.6). Owner, 24 Dec 2026: a podium for the top 3 (2nd left,
 * 1st centre and tallest with the trophy, 3rd right), then places 4 to 6 as a compact league table.
 * Before any point there is no podium: the kelompok are listed in their own order without a place.
 * Every podium step and table row is a button that opens a sheet with that kelompok's members only:
 * photo, name and department (owner, 24 Dec 2026). No points per person, no roles, no MBTI there.
 * `photos` is id → profile photo address, read on the server with the page.
 */
export function KlasemenScreen({ canPeek, revealed, groups, myGroupId, photos = {} }: { canPeek: boolean; revealed: boolean; groups: GroupStanding[]; myGroupId: string | null; photos?: Record<string, string> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const showTable = revealed || canPeek;
  const ranked = rankedStandings(groups);
  const scored = ranked.length > 0 && ranked[0].rank !== null;
  const podium = scored ? ranked.slice(0, 3) : [];
  const table = scored ? ranked.slice(3) : ranked;
  const myGroup = groups.find(group => group.id === myGroupId) ?? null;
  const myRank = scored ? ranked.find(group => group.id === myGroupId)?.rank ?? null : null;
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


        {groups.length > 0 && noScoresYet(groups) && <Banner tone="info" icon={<Trophy />} title="Belum ada poin">Poin kelompok mulai terisi saat game dan misi berjalan, 5 sampai 8 Januari 2027.</Banner>}
        {groups.length === 0 && <EmptyState icon={<Trophy />} title="Kelompok belum diumumkan">Klasemen tampil setelah panitia mengumumkan kelompok.</EmptyState>}
        {groups.length > 0 && <h2 className={css.kicker}>KLASEMEN {groups.length} KELOMPOK</h2>}
        {podium.length > 0 && (
          <ol className={own.podium} aria-label="Tiga besar">
            {podium.map((g, idx) => {
              const place = g.rank ?? idx + 1;
              const Icon = place === 1 ? Trophy : Medal;
              return (
                <li key={g.id} className={cx(own.slot, own[`slot${idx + 1}`])}>
                  <button
                    type="button"
                    className={cx(own.step, own[`place${Math.min(place, 3)}`])}
                    aria-haspopup="dialog"
                    aria-label={`Peringkat ${place}, ${g.name}, ${points(g)} poin. Lihat anggota`}
                    onClick={() => setOpenId(g.id)}
                  >
                    <span className={own.stepHead}>
                      <Icon aria-hidden className={own.stepIcon} />
                      <GroupBadge number={g.number} size={place === 1 ? "l" : "m"} />
                      <span className={own.stepName}>{g.name}</span>
                      <span className={own.stepPoints}>{points(g)} <span className={own.unit}>poin</span></span>
                    </span>
                    <span className={own.plinth}>{place}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}

        {table.length > 0 && (
          <div className={own.table}>
            <div className={own.tableHead} aria-hidden>
              {scored && <span className={own.colRank}>Pos</span>}
              <span className={own.colTeam}>Kelompok</span>
              <span className={own.colPoints}>Poin</span>
              <span className={own.chevron} />
            </div>
            <ol className={own.tableList} aria-label={scored ? "Peringkat berikutnya" : "Daftar kelompok"}>
              {table.map(g => (
                <li key={g.id}>
                  <button
                    type="button"
                    className={own.tableRow}
                    aria-haspopup="dialog"
                    aria-label={`${g.rank !== null ? `Peringkat ${g.rank}, ` : ""}${g.name}, ${points(g)} poin. Lihat anggota`}
                    onClick={() => setOpenId(g.id)}
                  >
                    {scored && <span className={own.colRank}>{g.rank}</span>}
                    <span className={own.colTeam}>
                      <GroupBadge number={g.number} size="s" />
                      <span className={own.tableName}>{g.name}</span>
                    </span>
                    <span className={own.colPoints}>{points(g)}</span>
                    <ChevronRight aria-hidden className={own.chevron} />
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* The ranking first, my kelompok's report under it (owner, 24 Dec 2026). */}
        {myGroup && (
        <section className={css.heroCard} aria-label={`Rapor ${myGroup.name}`}>
          <div className={own.raporHead}>
            <span className={css.kicker}>RAPOR KELOMPOKKU</span>
            <Pill>{myGroup.name}</Pill>
          </div>
          <div className={own.raporTotal}>
            <span className={own.raporTotalValue}>{standingTotal(myGroup)}</span>
            <span className={own.raporTotalLabel}>poin total{myRank ? ` · peringkat ${myRank} dari ${groups.length}` : ""}</span>
          </div>
          <div className={css.grid2}>
            <div className={css.statBox}><span className={css.statLabel}>Guess the Spot</span><span className={css.statValue}>{myGroup.scores.gts}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Karaoke Battle</span><span className={css.statValue}>{myGroup.scores.karaoke}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Night Bingo</span><span className={css.statValue}>{myGroup.scores.bingo}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Wahana</span><span className={css.statValue}>{myGroup.scores.wahana}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Misi</span><span className={css.statValue}>{myGroup.scores.misi}</span></div>
            <div className={css.statBox}><span className={css.statLabel}>Momen</span><span className={css.statValue}>{myGroup.scores.momen}</span></div>
            <div className={cx(css.statBox, own.raporWide)}><span className={css.statLabel}>Jejak karbon</span><span className={css.statValue}>{myGroup.scores.karbon}</span></div>
          </div>
        </section>
        )}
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
