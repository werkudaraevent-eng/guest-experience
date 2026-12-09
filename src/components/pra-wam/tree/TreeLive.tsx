"use client";

import { useEffect, useState } from "react";
import { praWamApi } from "@/lib/routes";
import type { MyTree, TreeBoardView } from "@/lib/server/pra-wam/tree-lighting";
import { praWamRequest } from "../api";
import { TreeBoard, TreeLighting } from "./TreeLighting";
import css from "./tree.module.css";

/* Phones ask rarely and each at its own moment (4 Des 2026: about 60 phones asking every 5 seconds together was too much);
   the one TV asks often. A failed ask is tried again later and later (up to four times the wait), and says so after two. */
const PHONE_MS = 10_000, TV_MS = 5000;
const spread = (ms: number) => ms * (0.75 + Math.random() * 0.5);

/** Asks `load` every so often while the page is visible and `active`, so a change shows without reloading. `stuck`: the last asks all failed. */
function usePoll<T>(initial: T, load: () => Promise<T>, active: (value: T) => boolean, every: number): [T, () => void, boolean] {
  const [value, setValue] = useState(initial);
  const [misses, setMisses] = useState(0);
  useEffect(() => {
    if (!active(value)) return;
    let gone = false, timer = 0, failed = 0;
    const next = () => { timer = window.setTimeout(tick, spread(every * Math.min(2 ** failed, 4))); };
    const tick = () => {
      if (document.visibilityState !== "visible") return next();
      load().then(result => { if (gone) return; failed = 0; setMisses(0); setValue(result); })
        .catch(() => { if (gone) return; failed += 1; setMisses(failed); next(); });
    };
    next();
    return () => { gone = true; window.clearTimeout(timer); };
  }, [value, load, active, every]);
  return [value, () => { load().then(result => { setMisses(0); setValue(result); }).catch(() => undefined); }, misses >= 2];
}

/** Asked again until this person's spot has a name: that is only after "Selesai memutar" (their group opens earlier, with their spin). */
const notOpen = (value: MyTree | null) => !!value && !value.plates[value.mine]?.spot;
/** Tells the server the wheel stopped (a failure is tried again the next time the page opens: this device remembers the spin); `then` runs once it is recorded. */
const tellSpun = (then?: () => void) => { praWamRequest<null>(praWamApi.tree, { method: "POST", json: { action: "putar" } }).then(() => then?.()).catch(() => undefined); };
const loadMine = () => praWamRequest<MyTree | null>(praWamApi.tree).then(result => result.data);

/** The wheel page: the person's own state; once they spun it is asked again at once (their group opens), and every few seconds until the spot's name is open. */
export function TreeLightingLive({ initial, backHref }: { initial: MyTree; backHref: string }) {
  const [value, reload, stuck] = usePoll<MyTree | null>(initial, loadMine, notOpen, PHONE_MS);
  const tree = value ?? initial;
  return <>
    {stuck && <p role="status" className={css.stuck}>Koneksi sedang tersendat. Halaman ini mencoba lagi sendiri, tidak perlu ditutup.</p>}
    <TreeLighting plates={tree.plates} mine={tree.mine} team={tree.team} guide={tree.guide} revealed={tree.revealed} storageKey={`wam-pohon-${tree.drawnAt}`} backHref={backHref}
    spun={tree.spun} onSpun={() => tellSpun(reload)} />
  </>;
}

const always = () => true;

/** The TV board, asked again every few seconds (the panitia may open or close the spots, or draw again). */
export function TreeBoardLive({ initial, feedUrl }: { initial: TreeBoardView; feedUrl: string }) {
  const [load] = useState(() => () => fetch(feedUrl, { cache: "no-store" }).then(response => response.json()).then((result: { ok: boolean; data?: TreeBoardView }) => {
    if (!result.ok || !result.data) throw new Error("tv");
    return result.data;
  }));
  const [board] = usePoll(initial, load, always, TV_MS);
  return <TreeBoard plates={board.plates} revealed={board.revealed} showCount={board.showCount} />;
}
