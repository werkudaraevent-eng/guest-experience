"use client";

import { useT } from "@/components/main-wam/i18n";
import { GroupBadge } from "@/components/main-wam/ui";
import { begun, byTime, heatPlaces, poolOf, timeText, type Rules, type Slot, type SportPlay } from "@/lib/main-wam/lomba";
import type { ScoreGroup } from "@/lib/main-wam/nilai";
import css from "./lomba.module.css";

type T = ReturnType<typeof useT>;
/** "Pool A", "Semifinal 1", "Final". */
export const slotName = (t: T, slot: Slot) => t(`olympics.slot.${/^[ab]\d$/.test(slot) ? slot[0] as "a" | "b" : slot as "s1" | "s2" | "p3" | "f" | "h1" | "h2"}`);

export function Team({ group }: { group: ScoreGroup | undefined }) {
  return group ? <span className={css.team}><GroupBadge number={group.number} size="s" /><span>{group.name}</span></span> : <span className={css.team}>-</span>;
}

/** The standings of one sport so far: both pools, or for renang the times of both heats and of the final. */
export function SportTables({ rules, play, groups }: { rules: Rules; play: SportPlay; groups: ScoreGroup[] }) {
  const t = useT();
  const of = (id: string) => groups.find(group => group.id === id);
  if (rules.kind === "waktu") {
    const { h1, h2, f } = play.bouts;
    // A heat filled in without times stands on its own: its order says nothing about the other heat.
    const apart = !!h1?.order || !!h2?.order;
    const fastest = byTime([h1, h2]), heats = fastest.map(time => ({ ...time, place: 1 + fastest.filter(other => other.ms < time.ms).length }));
    // Who has no time yet (or did not finish) stands under the others, without a place.
    const table = (name: string, times: ReturnType<typeof heatPlaces>, all: readonly string[]) => <table className={css.table} aria-label={name}>
      <caption>{name}</caption>
      <thead><tr><th scope="col" className={css.pos}>{t("olympics.rank")}</th><th scope="col" className={css.who}>{t("olympics.team")}</th><th scope="col" className={css.time}>{t("olympics.time")}</th></tr></thead>
      <tbody>{times.map(({ id, ms, place }) => <tr key={id}><td className={css.pos}>{place}</td><th scope="row" className={css.who}><Team group={of(id)} /></th><td className={css.strong}>{ms === null ? "-" : timeText(ms)}</td></tr>)}
        {all.filter(id => !times.some(time => time.id === id)).map(id => <tr key={id}><td className={css.pos} /><th scope="row" className={css.who}><Team group={of(id)} /></th><td>-</td></tr>)}</tbody>
    </table>;
    return <div className={css.tables}>
      {begun(f) && table(t("olympics.slot.f"), heatPlaces(f), f.teams)}
      {play.pools && apart && ([h1, h2] as const).map((heat, at) => <div key={at}>{table(t(at ? "olympics.slot.h2" : "olympics.slot.h1"), heatPlaces(heat), play.pools![at])}</div>)}
      {play.pools && !apart && table(`${t("olympics.slot.h1")} + ${t("olympics.slot.h2")}`, heats, play.pools.flat())}
      <p className={css.note}>{t("olympics.heatRule")}</p>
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
