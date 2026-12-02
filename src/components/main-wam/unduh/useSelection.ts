"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { DownloadItem } from "@/lib/main-wam/unduh/parts";

/*
 * What a grid has selected (keputusan 46): the photos as download items (id, capture time, address), kept in the order they were picked.
 * "Select all in the album" adds items the grid has not loaded; the grid only reads `has`, so tiles that appear later (Muat lagi) come up
 * already selected. `range` is shift-click: everything between the last toggled photo and this one, in the order the grid shows them.
 */
export function useSelection() {
  const [active, setActive] = useState(false);
  const [picked, setPicked] = useState<ReadonlyMap<string, DownloadItem>>(() => new Map());
  const last = useRef<string | null>(null);

  const enter = useCallback((first?: DownloadItem) => {
    setActive(true);
    if (first) { setPicked(new Map([[first.id, first]])); last.current = first.id; }
  }, []);
  const clear = useCallback(() => { setPicked(new Map()); last.current = null; }, []);
  const exit = useCallback(() => { setActive(false); setPicked(new Map()); last.current = null; }, []);
  const toggle = useCallback((item: DownloadItem) => {
    setPicked(current => { const next = new Map(current); if (next.has(item.id)) next.delete(item.id); else next.set(item.id, item); return next; });
    last.current = item.id;
  }, []);
  const add = useCallback((items: readonly DownloadItem[]) => {
    setPicked(current => { const next = new Map(current); for (const item of items) if (!next.has(item.id)) next.set(item.id, item); return next; });
  }, []);
  /** Shift-click: from the last toggled photo to this one, in the grid's order, all selected. Without a last one it is a plain toggle. */
  const range = useCallback((order: readonly DownloadItem[], to: DownloadItem) => {
    const from = last.current ? order.findIndex(item => item.id === last.current) : -1;
    const at = order.findIndex(item => item.id === to.id);
    if (from < 0 || at < 0) { toggle(to); return; }
    add(order.slice(Math.min(from, at), Math.max(from, at) + 1));
    last.current = to.id;
  }, [add, toggle]);

  const has = useCallback((id: string) => picked.has(id), [picked]);
  const items = useMemo(() => [...picked.values()], [picked]);
  return useMemo(() => ({ active, count: picked.size, items, has, enter, exit, clear, toggle, add, range }), [active, picked.size, items, has, enter, exit, clear, toggle, add, range]);
}

export type Selection = ReturnType<typeof useSelection>;
