"use client";

import { useCallback, useEffect, useState } from "react";
import { isPetaBase, PETA_BASE_URL, type PetaBase } from "@/lib/main-wam/peta/base";

/*
 * The base map file (roads, parks, water, buildings of the 3 km circle: 85 KB, 34 KB gzipped) is loaded when the map screen
 * opens and not before: Beranda's card and Saya's row never fetch it. Once loaded it stays for the next time the screen opens
 * (the browser's own cache holds it between visits). A file that does not load, or is not the file we know, is "gagal": the
 * list keeps working and "Coba lagi" tries again.
 */

export type BaseState = { status: "memuat" } | { status: "ok"; base: PetaBase } | { status: "gagal" };

let loaded: PetaBase | null = null;

export function useBase(forced?: BaseState): { state: BaseState; retry: () => void } {
  // A forced state (the preview page) is the state it starts in; the page remounts the screen to change it.
  const [state, setState] = useState<BaseState>(() => forced ?? (loaded ? { status: "ok", base: loaded } : { status: "memuat" }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (forced || loaded) return;
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(PETA_BASE_URL, { signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const json: unknown = await response.json();
        if (!isPetaBase(json)) throw new Error("not the base map");
        loaded = json;
        setState({ status: "ok", base: json });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setState({ status: "gagal" });
      }
    })();
    return () => controller.abort();
  }, [attempt, forced]);

  const retry = useCallback(() => { setState({ status: "memuat" }); setAttempt(count => count + 1); }, []);
  return { state, retry };
}
