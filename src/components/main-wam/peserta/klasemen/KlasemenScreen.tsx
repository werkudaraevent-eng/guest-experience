"use client";

import { useState } from "react";
import { ChevronRight, Trophy } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, cx, EmptyState, GroupBadge, Pill, Sheet } from "@/components/main-wam/ui";
import { noScoresYet, sortStandings, standingTotal, type DetailedStanding, type GroupStanding } from "@/lib/main-wam/klasemen";
import css from "../v2.module.css";
import { Members, PointSources } from "./AsalPoin";
import own from "./klasemen.module.css";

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

/**
 * Klasemen WAM & Rapor Kelompokku (FigCraft B4.6). Owner, 24 Dec 2026: a podium for the top 3 (2nd left,
 * 1st centre and tallest with the trophy, 3rd right). Owner, 26 Dec 2026: under it, in the same card, the
 * full list of every kelompok (the top 3 too), with the viewer's own kelompok marked.
 * Each kelompok shows its photo, or its standard picture until it has one (GroupBadge; owner, 26 Dec 2026).
 * Before any point there is no podium: the kelompok are listed in their own order without a place.
 * Every podium step and table row is a button that opens a sheet with that kelompok: where its points come from, then
 * its members with what each brought (owner, 31 Dec 2026; before that members only). No roles, no MBTI there. Whose
 * points a viewer sees is decided on the server (`detail.people`); without them the sheet lists the members by name.
 * While the ranking switch is off a peserta gets an empty state; BOD and Panitia (`canPeek`) always see the
 * whole screen, with no note about it (owner, 26 Dec 2026).
 * `photos` is id → profile photo address, read on the server with the page.
 */
export function KlasemenScreen({ canPeek, revealed, groups, myGroupId, photos = {} }: { canPeek: boolean; revealed: boolean; groups: DetailedStanding[]; myGroupId: string | null; photos?: Record<string, string> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  // From the rapor, which already shows the sources: only what each member brought.
  const [membersOnly, setMembersOnly] = useState(false);
  const open = (id: string, members = false) => { setMembersOnly(members); setOpenId(id); };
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
                        aria-label={`Peringkat ${place}, ${g.name}, ${points(g)} poin. Lihat asal poin`}
                        onClick={() => open(g.id)}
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
                      aria-label={`${g.rank !== null ? `Peringkat ${g.rank}, ` : ""}${g.name}${mine ? ", kelompokmu" : ""}, ${points(g)} poin. Lihat asal poin`}
                      onClick={() => open(g.id)}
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
          <PointSources id="rapor" scores={myGroup.scores} detail={myGroup.detail} />
          {myGroup.detail?.people && <Button variant="secondary" block aria-haspopup="dialog" onClick={() => open(myGroup.id, true)}>Lihat sumbangan anggota</Button>}
        </section>
        )}
      </div>

      <Sheet open={!!opened} onClose={() => setOpenId(null)} title={opened?.name ?? ""} subtitle={opened ? `Kelompok ${opened.number} · ${opened.members.length} anggota` : undefined} flush>
        {/* One block: the sheet's body is a flex column, where a List (overflow hidden) shrinks and loses its last members. */}
        {opened && <div className={own.sheet}>
          {!membersOnly && <div className={own.sheetPart}>
            <p className={own.raporTotal}><span className={own.raporTotalValue}>{points(opened)}</span><span className={own.raporTotalLabel}>poin total</span></p>
            <PointSources id="asal" scores={opened.scores} detail={opened.detail} earned />
          </div>}
          {opened.members.length > 0
            ? <Members group={opened} photos={photos} />
            : <p className={own.empty}>Anggota kelompok ini belum diisi panitia.</p>}
        </div>}
      </Sheet>
    </ScreenContent>
  );
}
