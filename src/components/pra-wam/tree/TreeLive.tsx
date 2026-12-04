"use client";

import { useEffect, useState } from "react";
import { praWamApi } from "@/lib/routes";
import type { MyTree, TreeBoardView } from "@/lib/server/pra-wam/tree-lighting";
import { praWamRequest } from "../api";
import { TreeBoard, TreeLighting } from "./TreeLighting";

const EVERY_MS = 5000;

/** Asks `load` every few seconds while the page is visible and `active`, so a change shows without reloading. */
function usePoll<T>(initial: T, load: () => Promise<T>, active: (value: T) => boolean): [T, () => void] {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    if (!active(value)) return;
    let gone = false;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      load().then(next => { if (!gone) setValue(next); }).catch(() => undefined);
    }, EVERY_MS);
    return () => { gone = true; window.clearInterval(id); };
  }, [value, load, active]);
  return [value, () => { load().then(setValue).catch(() => undefined); }];
}

/** Asked again until this person's spot has a name: that is only after "Selesai memutar" (their group opens earlier, with their spin). */
const notOpen = (value: MyTree | null) => !!value && !value.plates[value.mine]?.spot;
/** Tells the server the wheel stopped (a failure is tried again the next time the page opens: this device remembers the spin); `then` runs once it is recorded. */
const tellSpun = (then?: () => void) => { praWamRequest<null>(praWamApi.tree, { method: "POST", json: { action: "putar" } }).then(() => then?.()).catch(() => undefined); };
const loadMine = () => praWamRequest<MyTree | null>(praWamApi.tree).then(result => result.data);

/** The wheel page: the person's own state; once they spun it is asked again at once (their group opens), and every few seconds until the spot's name is open. */
export function TreeLightingLive({ initial, backHref }: { initial: MyTree; backHref: string }) {
  const [value, reload] = usePoll<MyTree | null>(initial, loadMine, notOpen);
  const tree = value ?? initial;
  return <TreeLighting plates={tree.plates} mine={tree.mine} team={tree.team} guide={tree.guide} revealed={tree.revealed} storageKey={`wam-pohon-${tree.drawnAt}`} backHref={backHref}
    spun={tree.spun} onSpun={() => tellSpun(reload)} />;
}

const always = () => true;

/** The TV board, asked again every few seconds (the panitia may open or close the spots, or draw again). */
export function TreeBoardLive({ initial, feedUrl }: { initial: TreeBoardView; feedUrl: string }) {
  const [load] = useState(() => () => fetch(feedUrl, { cache: "no-store" }).then(response => response.json()).then((result: { ok: boolean; data?: TreeBoardView }) => {
    if (!result.ok || !result.data) throw new Error("tv");
    return result.data;
  }));
  const [board] = usePoll(initial, load, always);
  return <TreeBoard plates={board.plates} revealed={board.revealed} showCount={board.showCount} />;
}
