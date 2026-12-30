"use client";

import { Fragment, useEffect, useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { useTick } from "@/components/main-wam/lomba/clock";
import { hasPlay, slotName, SportTables, Team } from "@/components/main-wam/lomba/SportTables";
import { useServerState } from "@/components/main-wam/panitia/api";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Card, GroupBadge, Pill, SectionHeader, Segmented } from "@/components/main-wam/ui";
import { begun, boutsOf, clockText, elapsedOf, isLive, leftText, rulesOf, SLOTS, timeText, type Bout, type Rules, type Slot, type SportPlay } from "@/lib/main-wam/lomba";
import type { OlympicsResults, ScoreGroup } from "@/lib/main-wam/nilai";
import { MEDALS } from "@/lib/main-wam/olympics-session";
import { mainWamApi } from "@/lib/routes";
import { mwRequest } from "../request";
import css from "./olympics.module.css";

/** Every phone at the courts asks at its own moment, so ±100 of them never ask in the same second; more often only while something is being played. */
const POLL_MS = { live: 8_000, quiet: 30_000 };
const JITTER = 0.3;

const METALS = ["gold", "silver", "bronze"] as const;
type LiveBout = { sport: string; name: string; rules: Rules; slot: Slot; bout: Bout };
type Playing = { id: string; name: string; rules: Rules; play: SportPlay };

/**
 * Gelanggang Nusantara for everyone (owner, 29 Dec 2026): what is being played now with its score and clock, the medal
 * table, the standings of each sport, and juara 1, 2 and 3. A kelompok in the medal table opens to all its matches
 * (owner, 30 Dec 2026). Reads itself again while open.
 */
export function OlympicsResultsScreen({ initial }: { initial: OlympicsResults }) {
  const t = useT();
  const [{ table, sports, now = 0 }, setResults] = useServerState(initial);
  const [stale, setStale] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const detailId = useId();

  const ready = sports.filter(sport => sport.winners.every(Boolean)).length;
  const [gold, silver, bronze] = MEDALS;
  const groups = table;
  const playing: Playing[] = sports.flatMap(({ id, name, play }) => { const rules = rulesOf({ id, name }); return rules && hasPlay(play) ? [{ id, name, rules, play }] : []; });
  const live: LiveBout[] = playing.flatMap(({ id, name, rules, play }) => SLOTS[rules.kind].flatMap(slot => { const bout = play.bouts[slot]; return isLive(bout) ? [{ sport: id, name, rules, slot, bout }] : []; }));
  // The sport of the moment, until a person chooses one: being played, or else the last one that began.
  const current = playing.find(sport => sport.id === chosen) ?? playing.find(sport => sport.id === live[0]?.sport) ?? playing.findLast(sport => Object.values(sport.play.bouts).some(begun)) ?? playing[0];
  const pace = live.length ? POLL_MS.live : POLL_MS.quiet;

  useEffect(() => {
    let on = true;
    const read = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<OlympicsResults>(mainWamApi.olympicsResults).then(({ data }) => { if (on) { setResults(data); setStale(false); } }).catch(() => { if (on) setStale(true); });
    };
    const timer = window.setInterval(read, pace * (1 + Math.random() * JITTER));
    document.addEventListener("visibilitychange", read);
    return () => { on = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [pace, setResults]);

  return <ScreenContent>
    {stale && <Banner tone="offline">{t("olympics.stale")}</Banner>}
    {live.length > 0 && <section className={css.section} aria-labelledby="mw-langsung">
      <SectionHeader title={<span id="mw-langsung">{t("olympics.live")}</span>} />
      {live.map(item => <LiveCard key={`${item.sport}-${item.slot}`} {...item} groups={groups} serverNow={now} />)}
    </section>}

    <section className={css.section} aria-labelledby="mw-medali">
      <SectionHeader title={<span id="mw-medali">{t("olympics.table")}</span>} sub={ready === sports.length ? t("olympics.done", { team: table.filter(row => row.place === 1).map(row => row.name).join(", ") }) : t("olympics.progress", { ready, all: sports.length })} />
      <Card className={css.board}>
        <table className={css.table} aria-labelledby="mw-medali">
          <thead><tr>
            <th scope="col" className={css.pos}>{t("olympics.rank")}</th>
            <th scope="col" className={css.who}>{t("olympics.team")}</th>
            {METALS.map(metal => <th key={metal} scope="col"><span className={css.medal} data-metal={metal} role="img" aria-label={t(`olympics.${metal}`)} /></th>)}
            <th scope="col">{t("olympics.total")}</th>
          </tr></thead>
          <tbody>{table.map(row => <Fragment key={row.id}><tr data-first={row.place === 1 && ready === sports.length ? "" : undefined}>
            <td className={css.pos}>{row.place}</td>
            <th scope="row" className={css.who}><button type="button" className={css.open} aria-expanded={opened === row.id} aria-controls={`${detailId}-${row.id}`} onClick={() => setOpened(opened === row.id ? null : row.id)}><GroupBadge number={row.number} size="s" /><span className={css.team}>{row.name}</span><ChevronDown aria-hidden className={css.chevron} /></button></th>
            {row.won.map((count, at) => <td key={METALS[at]} data-none={count ? undefined : ""}>{count}</td>)}
            <td className={css.total}>{row.total}</td>
          </tr>
          {opened === row.id && <tr className={css.detailRow}><td colSpan={6} id={`${detailId}-${row.id}`}><TeamResults id={row.id} playing={playing} groups={groups} /></td></tr>}</Fragment>)}</tbody>
        </table>
      </Card>
      {playing.length > 0 && <p className={css.note}>{t("olympics.tapTeam")}</p>}
      <p className={css.note}>{t("olympics.count", { gold, silver, bronze })}</p>
    </section>

    {current && <section className={css.section} aria-labelledby="mw-klasemen-cabang">
      <SectionHeader title={<span id="mw-klasemen-cabang">{t("olympics.standings")}</span>} />
      {playing.length > 1 && <Segmented label={t("olympics.pick")} value={current.id} onChange={setChosen} options={playing.map(({ id, name }) => ({ value: id, label: name.replace(/ 3 lawan 3$|^Estafet /i, "").replace(/^./, letter => letter.toUpperCase()) }))} />}
      <Card className={css.card}>
        <h3 className={css.name}>{current.name}</h3>
        <SportTables rules={current.rules} play={current.play} groups={groups} />
        <Matches {...current} groups={groups} />
      </Card>
    </section>}

    <section className={css.section} aria-labelledby="mw-juara">
      <SectionHeader title={<span id="mw-juara">{t("olympics.sports")}</span>} />
      {sports.map(({ id, name, winners }) => <Card key={id} as="section" aria-label={name} className={css.card}>
        <h3 className={css.name}>{name}</h3>
        {winners.some(Boolean)
          ? <ol className={css.rows}>{winners.map((group, index) => group && <li key={index} className={css.row} data-first={index === 0 ? "" : undefined}>
            <span className={css.place}><span className={css.medal} data-metal={METALS[index]} aria-hidden />{t("olympics.place", { n: index + 1 })}</span><GroupBadge number={group.number} size={index === 0 ? "m" : "s"} /><span className={css.team}>{group.name}</span>
          </li>)}</ol>
          : <p className={css.waiting}>{t("olympics.waiting")}</p>}
      </Card>)}
    </section>
  </ScreenContent>;
}

/** One match as it is played. Its clock goes on between two answers, from the server's own (`serverNow`), whatever this phone's clock says. */
function LiveCard({ name, rules, slot, bout, groups, serverNow }: LiveBout & { groups: ScoreGroup[]; serverNow: number }) {
  const t = useT();
  const running = bout.at !== null;
  const tick = useTick(running);
  // When this answer came in, on this phone.
  const [got, setGot] = useState<{ serverNow: number; at: number } | null>(null);
  if (tick !== null && got?.serverNow !== serverNow) setGot({ serverNow, at: tick });
  const elapsed = elapsedOf(bout, serverNow + (tick !== null && got ? Math.max(0, tick - got.at) : 0));
  const time = rules.kind === "skor" ? leftText(rules, elapsed) : clockText(elapsed);
  const over = rules.kind === "skor" && elapsed >= rules.minutes * 60_000;
  return <Card as="section" className={css.live} aria-label={`${name}, ${slotName(t, slot)}`}>
    <div className={css.liveHead}><span>{name}, {slotName(t, slot)}</span>
      {over ? <Pill tone="warning">{t("olympics.timeUp")}</Pill> : <Pill tone="active" dot pulse={running}>{running ? time : t("olympics.paused")}</Pill>}</div>
    {rules.kind === "skor"
      ? <div className={css.duel}>{bout.teams.map((id, at) => <div key={id} className={css.duelSide}><Team group={groups.find(group => group.id === id)} /><span className={css.big}>{bout.marks[at]}</span></div>)}</div>
      : <ul className={css.swim}>{bout.teams.map((id, at) => { const ms = bout.marks[at]; return <li key={id}><Team group={groups.find(group => group.id === id)} />{ms !== null && <span className={css.result}>{timeText(ms)}</span>}</li>; })}</ul>}
  </Card>;
}

/** Everything one kelompok played, sport by sport: whom it met, the score and who won, or its place and time in renang. */
function TeamResults({ id, playing, groups }: { id: string; playing: Playing[]; groups: ScoreGroup[] }) {
  const t = useT();
  const nameOf = (team: string) => groups.find(group => group.id === team)?.name ?? "-";
  const played = playing.flatMap(({ id: sport, name, rules, play }) => { const bouts = boutsOf(rules, play, id); return bouts.length ? [{ sport, name, rules, bouts }] : []; });
  if (!played.length) return <p className={css.waiting}>{t("olympics.noMatch")}</p>;
  return <div className={css.details}>{played.map(({ sport, name, rules, bouts }) => <div key={sport} role="group" aria-label={name}>
    <h3 className={css.sub}>{name}</h3>
    <ul className={css.list}>{bouts.map(({ slot, bout, rivals, won, place }) => {
      const at = bout.teams.indexOf(id), mine = bout.marks[at];
      const score = bout.order ? null : rules.kind === "skor" ? `${mine ?? 0} : ${bout.marks[1 - at] ?? 0}` : mine === null ? null : timeText(mine);
      return <li key={slot} className={css.played}>
        <span className={css.versus}>{rules.kind === "skor" && <strong>{t("olympics.versus", { team: nameOf(rivals[0]) })}</strong>}<span className={rules.kind === "skor" ? css.stage : undefined}>{slotName(t, slot)}</span></span>
        {score && <span className={css.result}>{score}</span>}
        {!bout.done ? <Pill tone="active" dot>{t("olympics.playing")}</Pill>
          : rules.kind === "skor" ? <Pill tone={won ? "success" : "neutral"}>{t(won ? "olympics.win" : "olympics.lose")}</Pill>
            : <Pill tone={place === 1 ? "success" : "neutral"}>{place ? t("olympics.finish", { n: place }) : t(bout.order ? "olympics.tookPart" : "olympics.noFinish")}</Pill>}
      </li>;
    })}</ul>
  </div>)}</div>;
}

/** The scores of the matches that have begun, the latest round first. Renang has only times, which are in its tables. */
function Matches({ rules, play, groups }: Playing & { groups: ScoreGroup[] }) {
  const t = useT();
  if (rules.kind === "waktu") return null;
  const played = [...SLOTS.skor].reverse().flatMap(slot => { const bout = play.bouts[slot]; return begun(bout) ? [{ slot, bout }] : []; });
  if (!played.length) return null;
  const nameOf = (id: string) => groups.find(group => group.id === id)?.name ?? "-";
  return <div className={css.matches}>
    <h4 className={css.sub}>{t("olympics.matches")}</h4>
    <ul className={css.list}>{played.map(({ slot, bout }) => {
      const [one, two] = bout.marks.map(mark => mark ?? 0);
      if (bout.order) return <li key={slot} className={css.match}>
        <span className={css.round}>{slotName(t, slot)}</span>
        <span className={css.home} data-won="">{nameOf(bout.order[0])}</span><span>{t("olympics.beat")}</span><span className={css.away}>{nameOf(bout.order[1])}</span>
      </li>;
      return <li key={slot} className={css.match}>
        <span className={css.round}>{slotName(t, slot)}</span>
        <span className={css.home} data-won={bout.done && one > two ? "" : undefined}>{nameOf(bout.teams[0])}</span>
        <span className={css.result}>{one} : {two}</span>
        <span className={css.away} data-won={bout.done && two > one ? "" : undefined}>{nameOf(bout.teams[1])}</span>
      </li>;
    })}</ul>
  </div>;
}
