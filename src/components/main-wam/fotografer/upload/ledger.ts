/*
 * What this browser has already sent through one link: the ids of the files (client-id.ts), kept in localStorage per link.
 * After a reload the photographer picks the folder again and the files that were sent are passed over at once (no resizing,
 * no request). Losing it costs only time: the server keeps a file once per id anyway.
 */

const MAX = 8000;

export type Ledger = { has: (id: string) => boolean; add: (id: string) => void; size: () => number };

const keyOf = (link: string) => `mw-fotografer-terkirim:${link.slice(-10)}`;

export function browserLedger(link: string, storage: Pick<Storage, "getItem" | "setItem"> | null = typeof localStorage !== "undefined" ? safeStorage() : null): Ledger {
  let ids: string[] = [];
  try { const raw = storage?.getItem(keyOf(link)); if (raw) ids = (JSON.parse(raw) as unknown[]).filter((id): id is string => typeof id === "string").slice(-MAX); } catch { /* an empty ledger */ }
  const set = new Set(ids);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    if (timer) return;
    // Many files finish in a burst: one write per moment, not per file.
    timer = setTimeout(() => { timer = null; try { storage?.setItem(keyOf(link), JSON.stringify([...set].slice(-MAX))); } catch { /* storage full or off */ } }, 400);
  };
  return {
    has: id => set.has(id),
    add: id => { if (!set.has(id)) { set.add(id); save(); } },
    size: () => set.size,
  };
}

function safeStorage(): Storage | null {
  try { return localStorage; } catch { return null; }
}
