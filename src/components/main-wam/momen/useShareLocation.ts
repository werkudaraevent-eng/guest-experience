"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/*
 * "Tandai lokasi" in the Momen camera (docs/main-wam/KONTRAK.md §13): whether the position of this phone goes with the photo, to match missions
 * and to name the known place nearest to it on the photo (never the exact position).
 *   mati      the default when the browser has not been allowed to share the location yet: nothing is read
 *   aktif     on: the position is followed while the camera is open, and the last fix goes with each photo
 *   ditolak   the browser refuses (permission blocked): the photo goes without a position
 * When the permission is already there the camera starts "aktif" (the chip says so, and one tap turns it off). A choice made
 * by tapping is remembered on this phone. The position is read only while this hook is mounted and "aktif".
 * Before the browser's own pop-up asks for the first time (permission "prompt" or unknown), the app explains once what the location is for
 * (`explaining`): Lanjutkan (`proceed`) turns it on and lets the browser ask, from that tap; Nanti saja (`later`) leaves it off. Shown once per phone.
 */

export type ShareMode = "mati" | "aktif" | "ditolak";
export type SharedFix = { latitude: number; longitude: number; accuracy: number };
const KEY = "mw-momen-lokasi";
/** Set once the app's own explanation was shown on this phone. */
const EXPLAINED_KEY = "mw-momen-lokasi-dijelaskan";
/** A fix older than this is not "where the photo was taken". */
const FRESH_MS = 2 * 60_000;

function remembered(value?: ShareMode): string | null {
  try {
    if (value === undefined) return window.localStorage.getItem(KEY);
    window.localStorage.setItem(KEY, value);
  } catch { /* private window or blocked storage: not remembered */ }
  return null;
}

function explained(mark?: true): boolean {
  try {
    if (mark) { window.localStorage.setItem(EXPLAINED_KEY, "ya"); return true; }
    return window.localStorage.getItem(EXPLAINED_KEY) !== null;
  } catch { return false; }
}

export function useShareLocation(available: boolean, preview?: ShareMode) {
  const [mode, setMode] = useState<ShareMode>(preview ?? "mati");
  const fix = useRef<(SharedFix & { at: number }) | null>(null);
  const watch = useRef<number | null>(null);
  const permission = useRef<PermissionState | "unknown">("unknown");
  const [explaining, setExplaining] = useState(false);

  const stop = useCallback(() => {
    if (watch.current !== null && typeof navigator !== "undefined") navigator.geolocation?.clearWatch(watch.current);
    watch.current = null;
    fix.current = null;
  }, []);
  const begin = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) { setMode("ditolak"); return; }
    if (watch.current !== null) return;
    watch.current = navigator.geolocation.watchPosition(
      position => { fix.current = { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: position.coords.accuracy, at: Date.now() }; },
      error => { if (error.code === error.PERMISSION_DENIED) { stop(); setMode("ditolak"); } },
      { enableHighAccuracy: true, maximumAge: 30_000, timeout: 20_000 },
    );
  }, [stop]);

  useEffect(() => {
    if (!available || preview) return;
    let gone = false;
    void (async () => {
      let state: PermissionState | "unknown" = "unknown";
      try { state = (await navigator.permissions.query({ name: "geolocation" as PermissionName })).state; } catch { /* not supported */ }
      if (gone) return;
      permission.current = state;
      if (state === "denied") { setMode("ditolak"); return; }
      if (state === "granted" && remembered() !== "mati") { setMode("aktif"); begin(); }
    })();
    return () => { gone = true; stop(); };
  }, [available, preview, begin, stop]);

  const turnOn = useCallback(() => {
    remembered("aktif");
    setMode("aktif");
    begin();
  }, [begin]);

  /** One tap: off → on (the browser may ask now, from this tap; the first time the app explains first), on → off. */
  const toggle = useCallback(() => {
    if (mode === "aktif") { stop(); setMode("mati"); remembered("mati"); return; }
    if (permission.current !== "granted" && permission.current !== "denied" && !explained()) { setExplaining(true); return; }
    turnOn();
  }, [mode, stop, turnOn]);

  /** Lanjutkan on the explanation: on, and the browser asks now (still from a tap). */
  const proceed = useCallback(() => { explained(true); setExplaining(false); turnOn(); }, [turnOn]);
  /** Nanti saja: stays off. */
  const later = useCallback(() => { explained(true); setExplaining(false); }, []);

  /** The position for a photo taken now, or null (off, blocked, none read yet, or too old). */
  const fixNow = useCallback((): SharedFix | null => {
    const last = fix.current;
    if (mode !== "aktif" || !last || Date.now() - last.at > FRESH_MS) return null;
    return { latitude: last.latitude, longitude: last.longitude, accuracy: last.accuracy };
  }, [mode]);

  return { mode, toggle, fixNow, explaining, proceed, later };
}
