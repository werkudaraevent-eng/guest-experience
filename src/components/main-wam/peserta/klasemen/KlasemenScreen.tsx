"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, Trophy } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Avatar, Banner, cx, EmptyState, GroupBadge, List, ListRow, Pill, Sheet } from "@/components/main-wam/ui";
import { EVENT_NAME } from "@/lib/main-wam/olympics-session";
import { noScoresYet, sortStandings, standingTotal, type GroupStanding } from "@/lib/main-wam/klasemen";
import { mainWamPath } from "@/lib/routes";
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

/** The rapor's rows, in the order the games are played. */
const SOURCES = [
  ["gts", "Games on Board"],
  ["karaoke", "Werkudara Got Talent: Karaoke Night"],
  ["bingo", "BNS Bingo Thriller"],
  ["wahana", "Jatim Park Time Bank Race"],
  ["misi", "Misi"],
  ["momen", "Momen"],
  ["karbon", "Jejak karbon"],
] as const;

/**
 * Klasemen WAM & Rapor Kelompokku (FigCraft B4.6). Owner, 24 Dec 2026: a podium for the top 3 (2nd left,
 * 1st centre and tallest with the trophy, 3rd right). Owner, 26 Dec 2026: under it, in the same card, the
 * full list of every kelompok (the top 3 too), with the viewer's own kelompok marked.
 * Each kelompok shows its photo, or its standard picture until it has one (GroupBadge; owner, 26 Dec 2026).
 * Before any point there is no podium: the kelompok are listed in their own order without a place.
 * Every podium step and table row is a button that opens a sheet with that kelompok's members only:
 * photo, name and department (owner, 24 Dec 2026). No points per person, no roles, no MBTI there.
 * While the ranking switch is off a peserta gets an empty state; BOD and Panitia (`canPeek`) always see the
 * whole screen, with no note about it (owner, 26 Dec 2026).
 * `photos` is id → profile photo address, read on the server with the page.
 */
export function KlasemenScreen({ canPeek, revealed, groups, myGroupId, photos = {} }: { canPeek: boolean; revealed: boolean; groups: GroupStanding[]; myGroupId: string | null; photos?: Record<string, string> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const ranked = rankedStandings(groups);
  const scored = ranked.length > 0 && ranked[0].rank !== null;
  const podium = scored ? ranked.slice(0, 3) : [];
  const myGroup = groups.find(group => group.id === myGroupId) ?? null;
  const myRank = scored ? ranked.find(group => group.id === myGroupId)?.rank ?? null : null;
  const opened = groups.find(group => group.id === openId) ?? null;

  if (!revealed && !canPeek) {
    return (
      <ScreenContent>
        <EmptyState icon={<Trophy />} title="Klasemen belum dibuka" />
      </ScreenContent>
    );
  }

  return (
    <ScreenContent>
      <div className={css.stack}>
        {groups.length > 0 && noScoresYet(groups) && <Banner tone="info" icon={<Trophy />} title="Belum ada poin">Poin kelompok mulai terisi saat game dan misi berjalan, 5 sampai 8 Januari 2027.</Banner>}
        {groups.length === 0 && <EmptyState icon={<Trophy />} title="Kelompok belum diumumkan">Klasemen tampil setelah panitia mengumumkan kelompok.</EmptyState>}
        {groups.length > 0 && <h2 className={css.kicker}>KLASEMEN {groups.length} KELOMPOK</h2>}
        {ranked.length > 0 && (
          <div className={own.board}>
            {podium.length > 0 && (
              <ol className={own.podium} aria-label="Tiga besar">
                {podium.map((g, idx) => {
                  const place = g.rank ?? idx + 1;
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
                          {place === 1 && <Trophy aria-hidden className={own.stepIcon} />}
                          <GroupBadge number={g.number} size={place === 1 ? "xl" : "l"} />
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

            <div className={own.tableHead} aria-hidden>
              {scored && <span className={own.colRank}>Pos</span>}
              <span className={own.colTeam}>Kelompok</span>
              <span className={own.colPoints}>Poin</span>
              <span className={own.chevron} />
            </div>
            <ol className={own.tableList} aria-label={scored ? "Peringkat semua kelompok" : "Daftar kelompok"}>
              {ranked.map(g => {
                const mine = g.id === myGroupId;
                return (
                  <li key={g.id}>
                    <button
                      type="button"
                      className={cx(own.tableRow, mine && own.mine)}
                      aria-haspopup="dialog"
                      aria-label={`${g.rank !== null ? `Peringkat ${g.rank}, ` : ""}${g.name}${mine ? ", kelompokmu" : ""}, ${points(g)} poin. Lihat anggota`}
                      onClick={() => setOpenId(g.id)}
                    >
                      {scored && <span className={own.colRank}>{g.rank}</span>}
                      <span className={own.colTeam}>
                        <GroupBadge number={g.number} />
                        <span className={own.tableText}>
                          <span className={own.tableName}>{g.name}</span>
                          {mine && <span className={own.mineLabel}>Kelompokmu</span>}
                        </span>
                      </span>
                      <span className={own.colPoints}>{points(g)}</span>
                      <ChevronRight aria-hidden className={own.chevron} />
                    </button>
                  </li>
                );
              })}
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
            <span className={own.raporTotalValue}>{points(myGroup)}</span>
            <span className={own.raporTotalLabel}>poin total{myRank ? ` · peringkat ${myRank} dari ${groups.length}` : ""}</span>
          </div>
          <dl className={own.raporList}>
            {SOURCES.map(([key, label]) => (
              <div key={key} className={own.raporRow}>
                <dt>{label}</dt>
                <dd>{myGroup.scores[key].toLocaleString("id-ID")}</dd>
              </div>
            ))}
            {/* Only while a vote counts in the Klasemen. */}
            {myGroup.scores.vote !== 0 && (
              <div className={own.raporRow}>
                <dt>Vote</dt>
                <dd>{myGroup.scores.vote.toLocaleString("id-ID")}</dd>
              </div>
            )}
            {/* Only once its juara umum are known; opens the result of every match. */}
            {myGroup.scores.olympics !== 0 && (
              <div className={own.raporRow}>
                <dt><Link href={mainWamPath.olympicsResults} className={own.raporLink}>{EVENT_NAME}<ChevronRight aria-hidden /></Link></dt>
                <dd>{myGroup.scores.olympics.toLocaleString("id-ID")}</dd>
              </div>
            )}
            {/* Points from the panitia outside the sources above, so the rows always add up to the total. */}
            {myGroup.scores.adjustment !== 0 && (
              <div className={own.raporRow}>
                <dt>Penyesuaian</dt>
                <dd>{myGroup.scores.adjustment.toLocaleString("id-ID")}</dd>
              </div>
            )}
          </dl>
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
