"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/main-wam/i18n";
import { useServerState } from "@/components/main-wam/panitia/api";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Card, GroupBadge } from "@/components/main-wam/ui";
import type { OlympicsResults } from "@/lib/main-wam/nilai";
import { mainWamApi } from "@/lib/routes";
import { mwRequest } from "../request";
import css from "./olympics.module.css";

/** Every phone at the courts asks at its own moment, so ±100 of them never ask in the same second. */
const POLL_MS = 30_000;
const JITTER_MS = 10_000;

/** Hasil WAM Olympics: juara 1, 2 and 3 of each sport. No sum: juara umum stays a surprise. Reads itself again while open. */
export function OlympicsResultsScreen({ initial }: { initial: OlympicsResults }) {
  const t = useT();
  const [{ sports }, setResults] = useServerState(initial);
  const [stale, setStale] = useState(false);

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
    <p className={css.intro}>{t("olympics.intro")}</p>
    {sports.map(({ id, name, winners }) => <Card key={id} as="section" aria-label={name} className={css.card}>
      <h2 className={css.name}>{name}</h2>
      {winners.some(Boolean)
        ? <ol className={css.rows}>{winners.map((group, index) => group && <li key={index} className={css.row} data-first={index === 0 ? "" : undefined}>
          <span className={css.place}>{t("olympics.place", { n: index + 1 })}</span><GroupBadge number={group.number} size={index === 0 ? "m" : "s"} /><span className={css.team}>{group.name}</span>
        </li>)}</ol>
        : <p className={css.waiting}>{t("olympics.waiting")}</p>}
    </Card>)}
  </ScreenContent>;
}
