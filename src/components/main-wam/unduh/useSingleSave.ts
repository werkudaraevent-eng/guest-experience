"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { photoFileName } from "@/lib/main-wam/unduh/names";
import { deliverPhoto, preparePhoto, saveByLink } from "./savePhoto";

/**
 * "Simpan foto" for one photo (the viewer, and one selected photo): fetch it, write its capture time into it, name it by that time and hand it
 * over. `idle` → `busy` while it is prepared → back to `idle`; on an iPhone whose share sheet needs a fresh tap it rests at `ready` and the
 * second tap (the same `save`) opens the sheet. A photo whose bytes cannot be read here is saved the plain way, by the file route's link.
 */
export type SingleState = "idle" | "busy" | "ready";

export function useSingleSave() {
  const [state, setState] = useState<SingleState>("idle");
  const prepared = useRef<{ key: string; file: File } | null>(null);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const settle = (next: SingleState) => { if (alive.current) setState(next); };

  const save = useCallback(async (input: { url: string; takenAt: string | null | undefined; id: string; /** A sample photo is a plain file: no stamping. */ plain?: boolean; name?: string }) => {
    const name = input.name ?? photoFileName(input.takenAt, { fallback: input.id });
    if (input.plain) { saveByLink(input.url, name); return; }
    const held = prepared.current;
    if (held && held.key === input.url) {
      prepared.current = null;
      settle("busy");
      try { await deliverPhoto(held.file, true); } finally { settle("idle"); }
      return;
    }
    settle("busy");
    const file = await preparePhoto({ url: input.url, name, takenAt: input.takenAt });
    if (!file) { settle("idle"); saveByLink(input.url, name); return; }
    const outcome = await deliverPhoto(file);
    if (outcome === "perlu-ketukan") { prepared.current = { key: input.url, file }; settle("ready"); return; }
    settle("idle");
  }, []);

  /** Forget a prepared photo (another photo was opened). */
  const reset = useCallback(() => { prepared.current = null; setState("idle"); }, []);
  return { state, save, reset };
}
