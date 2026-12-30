"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { clampZoom, cutPart, hasTorch, lensPart, lensZoom, zoomStops, type LensZoom } from "@/lib/main-wam/momen/camera-zoom";

/*
 * Zoom and flash of the live viewfinder (owner, 30 Dec 2026). What a browser lets an app do with the camera differs per phone, so
 * both ask the running camera what it can do and have a way without it: zoom is cut from the picture (camera-zoom.ts); the
 * front camera's flash is the screen itself, white for a moment. Only the back light has no stand-in.
 */

/** The light is on this long before the picture is taken: the camera needs a moment to settle its exposure. */
const LIGHT_MS = 600;
const SIZE = { width: { ideal: 1920 }, height: { ideal: 1920 } } satisfies MediaTrackConstraints;
type Settings = { zoom?: number; torch?: boolean };

export function useCameraControls(stream: RefObject<MediaStream | null>, facing: "environment" | "user") {
  const [lens, setLens] = useState<LensZoom | null>(null);
  const [torch, setTorch] = useState(false);
  const [zoom, setZoom] = useState(1);
  /** What the lens shows now, as a factor; the cut makes up the difference to `zoom`. */
  const [lensNow, setLensNow] = useState(1);
  const [flash, setFlash] = useState(false);
  /** The screen is the front camera's flash right now. */
  const [glow, setGlow] = useState(false);
  // What the async steps read: the values of this moment, not of the last drawing.
  const live = useRef({ track: null as MediaStreamTrack | null, lens: null as LensZoom | null, torch: false, zoom: 1, lensNow: 1, light: false, busy: false, plain: false });

  /** One set of settings at a time: a new one replaces every earlier one in the browser, so zoom and light always go together. */
  const send = useCallback(async (track: MediaStreamTrack) => {
    const now = live.current;
    const set: Settings = { ...(now.lens ? { zoom: lensPart(now.zoom, now.lens) * now.lens.base } : {}), ...(now.torch ? { torch: now.light } : {}) };
    if (!Object.keys(set).length) return;
    const advanced = [set as MediaTrackConstraintSet];
    // The size goes along, so a browser that starts over does not fall back to a small picture; Chrome refuses the mix and takes the set alone.
    if (!now.plain) {
      try { await track.applyConstraints({ ...SIZE, advanced }); return; } catch { now.plain = true; }
    }
    await track.applyConstraints({ advanced });
  }, []);

  /** The lens follows the zoom asked last; a pinch asks many times a second, one is on its way at a time. */
  const follow = useCallback(async () => {
    const now = live.current;
    if (now.busy) return;
    now.busy = true;
    try {
      while (now.track && now.lens && lensPart(now.zoom, now.lens) !== now.lensNow) {
        const track = now.track;
        const want = lensPart(now.zoom, now.lens);
        try { await send(track); } catch {
          // The lens does not move after all: everything is cut from the picture as it is now.
          if (now.track === track) { now.lens = null; setLens(null); }
          break;
        }
        if (now.track !== track) continue;
        now.lensNow = want;
        setLensNow(want);
      }
    } finally { now.busy = false; }
  }, [send]);

  const zoomTo = useCallback((wanted: number) => {
    const now = live.current;
    now.zoom = clampZoom(wanted, now.lens);
    setZoom(now.zoom);
    void follow();
  }, [follow]);

  /** The picture runs (again): what this camera can do is only known now. The zoom chosen before stays, on the same camera. */
  const onRunning = useCallback(() => {
    const now = live.current;
    const track = stream.current?.getTracks()[0] ?? null;
    if (!track || track === now.track) return;
    const can = (track.getCapabilities?.() ?? {}) as { zoom?: unknown; torch?: unknown };
    Object.assign(now, { track, lens: lensZoom(can.zoom), torch: hasTorch(can.torch), lensNow: 1, light: false, plain: false });
    setLens(now.lens);
    setTorch(now.torch);
    setLensNow(1);
    zoomTo(now.zoom);
  }, [stream, zoomTo]);

  const reset = useCallback(() => { live.current.zoom = 1; setZoom(1); }, []);

  /* Pinch: two fingers on the viewfinder. */
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ apart: number; zoom: number } | null>(null);
  const apart = () => { const [a, b] = [...fingers.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const onDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse") return;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pinch.current = fingers.current.size === 2 ? { apart: Math.max(1, apart()), zoom: live.current.zoom } : null;
  };
  const onMove = (event: PointerEvent) => {
    if (!fingers.current.has(event.pointerId)) return;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch.current && fingers.current.size === 2) zoomTo(pinch.current.zoom * apart() / pinch.current.apart);
  };
  const onEnd = (event: PointerEvent) => { fingers.current.delete(event.pointerId); pinch.current = null; };

  /* Flash. */
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const canFlash = facing === "user" || torch;
  /** The light on, and settled, before a picture; gives back what puts it out. Nothing when the flash is off. */
  const light = useCallback(async (): Promise<() => void> => {
    if (!flash || !canFlash) return () => undefined;
    const now = live.current;
    const track = now.track;
    const wait = () => new Promise<void>(resolve => setTimeout(resolve, LIGHT_MS));
    if (facing === "user") {
      setGlow(true);
      await wait();
      return () => { if (mounted.current) setGlow(false); };
    }
    const turn = async (on: boolean) => { now.light = on; if (track && track.readyState !== "ended") await send(track).catch(() => undefined); };
    await turn(true);
    await wait();
    return () => { void turn(false); };
  }, [flash, canFlash, facing, send]);

  return {
    zoom, zoomTo, reset, onRunning, stops: zoomStops(lens),
    /** How much larger the picture is drawn than the camera gives it. */
    cut: cutPart(zoom, lensNow),
    /** The same, at this moment (for the picture being taken). */
    cutNow: () => cutPart(live.current.zoom, live.current.lensNow),
    pinch: { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onEnd, onPointerCancel: onEnd, onPointerLeave: onEnd },
    flash: flash && canFlash, canFlash, setFlash, light, glow,
  };
}
