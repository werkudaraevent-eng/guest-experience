"use client";

import { useT } from "@/components/main-wam/i18n";
import { GroupBadge } from "@/components/main-wam/ui";
import { begun, poolOf, racePlaces, timeText, type Rules, type Slot, type SportPlay } from "@/lib/main-wam/lomba";
import type { ScoreGroup } from "@/lib/main-wam/nilai";
import css from "./lomba.module.css";

type T = ReturnType<typeof useT>;
/** "Pool A", "Semifinal 1", "Final". */
export const slotName = (t: T, slot: Slot) => t(`olympics.slot.${/^[ab]\d$/.test(slot) ? slot[0] as "a" | "b" : slot as "s1" | "s2" | "p3" | "f" | "r"}`);

export function Team({ group }: { group: ScoreGroup | undefined }) {
  return group ? <span className={css.team}><GroupBadge number={group.number} size="s" /><span>{group.name}</span></span> : <span className={css.team}>-</span>;
}

/** The standings of one sport so far: both pools, or for renang the times of the race. */
export function SportTables({ rules, play, groups }: { rules: Rules; play: SportPlay; groups: ScoreGroup[] }) {
  const t = useT();
  const of = (id: string) => groups.find(group => group.id === id);
  if (rules.kind === "waktu") {
    const { r } = play.bouts, name = t("olympics.slot.r"), places = racePlaces(r);
    // Who has no time yet (or did not finish) stands under the others, without a place.
    const rest = (begun(r) ? r.teams : groups.map(group => group.id)).filter(id => !places.some(row => row.id === id));
    return <div className={css.tables}>
      <table className={css.table} aria-label={name}>
        <caption>{name}</caption>
        <thead><tr><th scope="col" className={css.pos}>{t("olympics.rank")}</th><th scope="col" className={css.who}>{t("olympics.team")}</th><th scope="col" className={css.time}>{t("olympics.time")}</th></tr></thead>
        <tbody>{places.map(({ id, ms, place }) => <tr key={id}><td className={css.pos}>{place}</td><th scope="row" className={css.who}><Team group={of(id)} /></th><td className={css.strong}>{ms === null ? "-" : timeText(ms)}</td></tr>)}
          {rest.map(id => <tr key={id}><td className={css.pos} /><th scope="row" className={css.who}><Team group={of(id)} /></th><td>-</td></tr>)}</tbody>
      </table>
      <p className={css.note}>{t("olympics.raceRule")}</p>
    </div>;
  }
  if (!play.pools) return null;
  return <div className={css.tables}>
    {([0, 1] as const).map(at => {
      const { rows, scored } = poolOf(play, at), any = rows.some(row => row.played);
      const name = t("olympics.pool", { name: at ? "B" : "A" });
      return <table key={at} className={css.table} aria-label={name}>
        <caption>{name}</caption>
        <thead><tr>
          <th scope="col" className={css.pos}>{t("olympics.rank")}</th><th scope="col" className={css.who}>{t("olympics.team")}</th>
          <th scope="col">{t("olympics.played")}</th><th scope="col">{t("olympics.won")}</th><th scope="col">{t("olympics.diff")}</th>
        </tr></thead>
        <tbody>{rows.map(row => <tr key={row.id}>
          <td className={css.pos}>{any ? row.place : ""}</td><th scope="row" className={css.who}><Team group={of(row.id)} /></th>
          <td>{row.played}</td><td className={css.strong}>{row.won}</td><td>{!scored ? "-" : row.diff > 0 ? `+${row.diff}` : row.diff}</td>
        </tr>)}</tbody>
      </table>;
    })}
    <p className={css.note}>{t("olympics.poolRule")}</p>
  </div>;
}

/** Something of this sport is known: its pools are drawn, or a match has begun. */
export const hasPlay = (play: SportPlay | undefined): play is SportPlay => !!play && (!!play.pools || Object.values(play.bouts).some(begun));
