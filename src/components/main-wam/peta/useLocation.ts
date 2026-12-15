"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { haversineM, insideRadius, toLocal, type LatLng, type LocalPoint, type MapCenter } from "@/lib/main-wam/peta/geo";

/*
 * "Lokasiku": where the phone is, on the map, only when the person asks (the button; the system's permission is asked only
 * after a sentence saying the position stays on the phone). Nothing is stored or sent anywhere: the position lives in this
 * hook's state and goes away with the screen.
 * States: none (not asked), finding, active (inside the 3 km: a blue dot with the accuracy circle), outside (more than 3 km
 * from the centre: not drawn), denied, failed (the phone could not tell).
 */

export type LocationState =
  | { kind: "none" }
  | { kind: "finding" }
  | { kind: "active"; point: LocalPoint; accuracy: number; meters: number }
  | { kind: "outside"; meters: number }
  | { kind: "denied" }
  | { kind: "failed" };

/** What the phone already says about the permission, without asking: "granted", "denied", or "prompt" (never asked, or unknown). */
export async function locationPermission(): Promise<"granted" | "denied" | "prompt"> {
  try {
    const status = await navigator.permissions?.query({ name: "geolocation" });
    return status?.state ?? "prompt";
  } catch {
    return "prompt";
  }
}

export function useLocation(center: MapCenter, forced?: LocationState, onSettled?: (state: LocationState) => void) {
  // A forced state (the preview page) is the state it starts in; the page remounts the screen to change it.
  const [state, setState] = useState<LocationState>(forced ?? { kind: "none" });
  const watch = useRef<number | null>(null);
  const centerRef = useRef(center);
  const settled = useRef(onSettled);
  /** True from the moment the person said yes until the first answer (a position, or a refusal): only that answer is announced. */
  const awaiting = useRef(false);
  useEffect(() => { centerRef.current = center; settled.current = onSettled; });

  const stop = useCallback(() => {
    if (watch.current !== null && typeof navigator !== "undefined") navigator.geolocation?.clearWatch(watch.current);
    watch.current = null;
  }, []);
  useEffect(() => stop, [stop]);

  const finish = useCallback((next: LocationState) => {
    setState(next);
    if (!awaiting.current) return;
    awaiting.current = false;
    settled.current?.(next);
  }, []);

  const read = useCallback((position: GeolocationPosition) => {
    const here: LatLng = { lat: position.coords.latitude, lng: position.coords.longitude };
    const meters = haversineM(centerRef.current, here);
    finish(insideRadius(centerRef.current, here)
      ? { kind: "active", point: toLocal(centerRef.current, here), accuracy: Math.max(5, Math.round(position.coords.accuracy || 0)), meters }
      : { kind: "outside", meters });
  }, [finish]);

  /** The person said yes to the sentence (or the phone already said yes): this is the moment the system asks, if it has to. */
  const allow = useCallback(() => {
    awaiting.current = true;
    if (typeof navigator === "undefined" || !navigator.geolocation) { finish({ kind: "failed" }); return; }
    setState({ kind: "finding" });
    stop();
    watch.current = navigator.geolocation.watchPosition(read, error => {
      stop();
      finish({ kind: error.code === error.PERMISSION_DENIED ? "denied" : "failed" });
    }, { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 });
  }, [finish, read, stop]);

  const markDenied = useCallback(() => setState({ kind: "denied" }), []);

  return { state, allow, markDenied };
}
