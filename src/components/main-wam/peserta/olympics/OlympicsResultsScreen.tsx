"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/main-wam/i18n";
import { useServerState } from "@/components/main-wam/panitia/api";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Card, GroupBadge, SectionHeader } from "@/components/main-wam/ui";
import type { OlympicsResults } from "@/lib/main-wam/nilai";
import { MEDALS } from "@/lib/main-wam/olympics-session";
import { mainWamApi } from "@/lib/routes";
import { mwRequest } from "../request";
import css from "./olympics.module.css";

/** Every phone at the courts asks at its own moment, so ±100 of them never ask in the same second. */
const POLL_MS = 30_000;
const JITTER_MS = 10_000;

const METALS = ["gold", "silver", "bronze"] as const;

/** Hasil WAM Olympics, as at the Olympics (owner, 29 Dec 2026): the medal table, then juara 1, 2 and 3 of each sport. Reads itself again while open. */
export function OlympicsResultsScreen({ initial }: { initial: OlympicsResults }) {
  const t = useT();
  const [{ table, sports }, setResults] = useServerState(initial);
  const [stale, setStale] = useState(false);

  const ready = sports.filter(sport => sport.winners.every(Boolean)).length;
  const [gold, silver, bronze] = MEDALS;

  useEffect(() => {
    let live = true;
    const read = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<OlympicsResults>(mainWamApi.olympicsResults).then(({ data }) => { if (live) { setResults(data); setStale(false); } }).catch(() => { if (live) setStale(true); });
    };
    const timer = window.setInterval(read, POLL_MS + Math.random() * JITTER_MS);
    document.addEventListener("visibilitychange", read);
    return () => { live = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [setResults]);

  return <ScreenContent>
    {stale && <Banner tone="offline">{t("olympics.stale")}</Banner>}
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
          <tbody>{table.map(row => <tr key={row.id} data-first={row.place === 1 && ready === sports.length ? "" : undefined}>
            <td className={css.pos}>{row.place}</td>
            <th scope="row" className={css.who}><span><GroupBadge number={row.number} size="s" /><span className={css.team}>{row.name}</span></span></th>
            {row.won.map((count, at) => <td key={METALS[at]} data-none={count ? undefined : ""}>{count}</td>)}
            <td className={css.total}>{row.total}</td>
          </tr>)}</tbody>
        </table>
      </Card>
      <p className={css.note}>{t("olympics.count", { gold, silver, bronze })}</p>
    </section>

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
