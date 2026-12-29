"use client";

import { ArrowDown, Camera, Equal, Images, Leaf, MapPin, Medal, MicVocal, Puzzle, RollerCoaster, Target, User, UserSearch, Users, Vote, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent } from "@/components/main-wam/shell";
import { BINGO_LINE_POINTS } from "@/lib/main-wam/bingo";
import { number } from "@/lib/main-wam/i18n";
import { EVENT_NAME } from "@/lib/main-wam/olympics-session";
import { AVERAGE_EXAMPLE, BINGO_EXAMPLE, RIDE_EXAMPLE, type PointRange, type TeamPointSources } from "@/lib/main-wam/poin-kelompok";
import css from "./poin-kelompok.module.css";

type Item = { icon: LucideIcon; name: string; note: string; value: string; extra?: ReactNode };

/**
 * Poin kelompok, the illustrated guide (owner, 29 Dec 2026: understood at a glance). First the whole flow in one picture:
 * done together goes to the team in full, done alone as the average of all members. Then each way with a worked
 * example and its sources. The pictures use sample figures and say so; the lists carry Admin's numbers, and a source
 * without points has no row. Nothing here says when the ranking opens.
 */
export function TeamPointsScreen({ sources }: { sources: TeamPointSources }) {
  const t = useT();
  const { lang } = useLang();
  const n = (value: number) => number(lang, value);
  const plus = (value: number) => `+${n(value)}`;
  const upTo = (max: number) => t("poin.tim.upTo", { max: n(max) });
  const range = ({ min, max }: PointRange) => (min === max ? n(max) : t("poin.tim.range", { min: n(min), max: n(max) }));
  const { bingo, rides, free, karaoke, votes, olympics, missionTeam, missionOwn, train, momen, karbon } = sources;
  const { members, played, points } = AVERAGE_EXAMPLE;
  const total = played * points;
  const average = total / members;
  const side = bingo?.size ?? 4;
  const photos = side * BINGO_EXAMPLE.points;

  const together: Item[] = [
    ...(bingo ? [{ icon: Camera, name: "BNS Bingo Thriller", note: t("poin.tim.bingo", { cell: range(bingo.cell), line: n(bingo.line), full: n(bingo.full) }), value: upTo(bingo.max) }] : []),
    ...(rides ? [{ icon: RollerCoaster, name: "Jatim Park Time Bank Race", note: t("poin.tim.rides"), value: range(rides) }] : []),
    ...(free ? [{ icon: Images, name: t("poin.tim.free"), note: t("poin.tim.freeSub", { max: n(free.max) }), value: n(free.points) }] : []),
    ...(karaoke ? [{
      icon: MicVocal, name: "Werkudara Got Talent: Karaoke Night", value: upTo(karaoke.max),
      note: karaoke.bodWeight === null ? t("poin.tim.karaoke") : t("poin.tim.karaokeSides", { bod: karaoke.bodWeight, rest: 100 - karaoke.bodWeight }),
      extra: karaoke.bodWeight === null ? undefined : <span className={css.share} aria-hidden><i style={{ flexGrow: karaoke.bodWeight }} /><i style={{ flexGrow: 100 - karaoke.bodWeight }} /></span>,
    }] : []),
    ...votes.map(vote => ({ icon: Vote, name: vote.title, note: t("poin.tim.vote"), value: upTo(vote.max) })),
    ...(olympics ? [{ icon: Medal, name: EVENT_NAME, note: t("poin.tim.olympics", { one: n(olympics[0]), two: n(olympics[1]), three: n(olympics[2]) }), value: upTo(olympics[0]) }] : []),
    ...(missionTeam ? [{ icon: Target, name: t("poin.guide.misiKelompok"), note: t("poin.tim.missionTeam"), value: range(missionTeam) }] : []),
  ];
  const alone: Item[] = [
    ...train.map(game => ({ icon: game.person ? UserSearch : Puzzle, name: game.title, note: t("poin.tim.perPerson"), value: upTo(game.max) })),
    ...(missionOwn ? [{ icon: MapPin, name: t("poin.guide.misiMandiri"), note: t("poin.tim.missionOwn"), value: range(missionOwn) }] : []),
    ...(momen ? [{ icon: Images, name: t("poin.tim.momen"), note: t("poin.tim.momenSub"), value: "" }] : []),
    ...(karbon > 0 ? [{ icon: Leaf, name: t("poin.kind.karbon"), note: t("poin.tim.karbonSub"), value: n(karbon) }] : []),
  ];

  return <ScreenContent className={css.page}>
    <section className={css.flow} aria-labelledby="poin-alur">
      <h2 id="poin-alur" className={css.title}>{t("poin.tim.flow")}</h2>
      <div className={css.lanes}>
        <div className={css.lane}>
          <span className={css.picture} aria-hidden><Users /></span>
          <h3 className={css.laneName}>{t("poin.tim.together")}</h3>
          <p className={css.small}>{t("poin.tim.flowTogether")}</p>
          <p className={css.rule}>{t("poin.tim.whole")}</p>
          <p className={css.gain}>{plus(RIDE_EXAMPLE)}</p>
        </div>
        <div className={css.lane}>
          <span className={css.crowd} aria-hidden>{Array.from({ length: members }, (_, i) => <User key={i} data-out={i >= played ? "" : undefined} />)}</span>
          <h3 className={css.laneName}>{t("poin.tim.alone")}</h3>
          <p className={css.small}>{t("poin.tim.flowAlone", { members, played })}</p>
          <p className={css.rule}>{t("poin.tim.average")}</p>
          <p className={css.gain}>{plus(average)}</p>
        </div>
      </div>
      <span className={css.merge} aria-hidden><ArrowDown /></span>
      <div className={css.team}>
        <span>{t("poin.tim.teamPoints")}</span>
        <strong>{n(RIDE_EXAMPLE)} + {n(average)} = {n(RIDE_EXAMPLE + average)}</strong>
      </div>
      <p className={css.small}>{t("poin.tim.sample")}</p>
    </section>

    {together.length > 0 && <section className={css.way} aria-labelledby="poin-bersama">
      <WayHead id="poin-bersama" title={t("poin.tim.together")} rule={t("poin.tim.whole")} text={t("poin.tim.togetherRule")} />
      {bingo && <div className={css.example}><p className={css.exampleName}>{t("poin.tim.bingoExample")}</p><div className={css.board}>
        <span className={css.cells} data-size={side} aria-hidden>{Array.from({ length: side * side }, (_, i) => <i key={i} data-on={i >= side && i < side * 2 ? "" : undefined} />)}</span>
        <dl className={css.sum}>
          <div><dt>{t("poin.tim.bingoPhotos", { count: side })}</dt><dd>{plus(photos)}</dd></div>
          <div><dt>{t("poin.tim.bingoLine")}</dt><dd>{plus(BINGO_LINE_POINTS)}</dd></div>
          <div><dt>{t("poin.tim.bingoSum")}</dt><dd>{plus(photos + BINGO_LINE_POINTS)}</dd></div>
        </dl>
      </div></div>}
      <Sources items={together} />
    </section>}

    {alone.length > 0 && <section className={css.way} aria-labelledby="poin-sendiri">
      <WayHead id="poin-sendiri" title={t("poin.tim.alone")} rule={t("poin.tim.average")} text={t("poin.tim.aloneRule")} />
      <div className={css.example}><p className={css.exampleName}>{t("poin.tim.averageExample", { members })}</p><ol className={css.steps}>
        <li><Step title={t("poin.tim.step1")} text={t("poin.tim.step1Text")} />
          <span className={css.people} aria-hidden>{Array.from({ length: members }, (_, i) => <span key={i} data-out={i >= played ? "" : undefined}><User />{i < played ? n(points) : 0}</span>)}</span></li>
        <li><Step title={t("poin.tim.step2")} text={t("poin.tim.step2Text", { played, points: n(points) })} result={n(total)} /></li>
        <li><Step title={t("poin.tim.step3")} text={t("poin.tim.step3Text", { members })} result={plus(average)} strong /></li>
      </ol></div>
      <Sources items={alone} />
    </section>}

    <section className={css.way} aria-labelledby="poin-setara">
      <h2 id="poin-setara" className={css.title}>{t("poin.tim.fair")}</h2>
      <div className={css.fair}>{[9, 10].map(size => <div key={size}>
        <span className={css.crowd} aria-hidden>{Array.from({ length: size }, (_, i) => <User key={i} />)}</span>
        <span className={css.small}>{t("poin.tim.fairRow", { members: size, points: n(points) })}</span>
        <span className={css.calc}>{n(size * points)} : {size}</span>
        <strong className={css.gain}>{plus(points)}</strong>
      </div>)}<Equal aria-hidden className={css.equal} /></div>
      <p className={css.text}>{t("poin.tim.fairText")}</p>
    </section>

    {(alone.length > 0 || bingo || missionTeam) && <section className={css.way} aria-labelledby="poin-tips">
      <h2 id="poin-tips" className={css.title}>{t("poin.tim.tips")}</h2>
      <ul className={css.tips}>
        {alone.length > 0 && <li>{t("poin.tim.tip1")}</li>}
        {bingo && <li>{t("poin.tim.tip2", { line: n(bingo.line) })}</li>}
        {missionTeam && <li>{t("poin.tim.tip3")}</li>}
      </ul>
    </section>}

    <section className={css.own} aria-labelledby="poin-pribadi">
      <h2 id="poin-pribadi" className={css.laneName}>{t("poin.tim.own")}</h2>
      <p className={css.small}>{t("poin.tim.ownText")}</p>
    </section>
  </ScreenContent>;
}

function WayHead({ id, title, rule, text }: { id: string; title: string; rule: string; text: string }) {
  return <>
    <div className={css.wayHead}><h2 id={id} className={css.title}>{title}</h2><span className={css.rule}>{rule}</span></div>
    <p className={css.text}>{text}</p>
  </>;
}

function Step({ title, text, result, strong }: { title: string; text: string; result?: string; strong?: boolean }) {
  return <div className={css.step}>
    <span><b>{title}</b><small>{text}</small></span>
    {result && <strong data-strong={strong ? "" : undefined}>{result}</strong>}
  </div>;
}

function Sources({ items }: { items: Item[] }) {
  return <ul className={css.list}>{items.map(({ icon: Icon, name, note, value, extra }, i) => <li key={`${i}-${name}`}>
    <Icon aria-hidden />
    <span className={css.name}><b>{name}</b><small>{note}</small>{extra}</span>
    {value && <span className={css.value}>{value}</span>}
  </li>)}</ul>;
}
