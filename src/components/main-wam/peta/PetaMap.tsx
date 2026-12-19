"use client";

import { ExternalLink, Hotel, LocateFixed, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type Ref } from "react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { cx } from "@/components/main-wam/ui";
import { mainRoadNames, OSM_COPYRIGHT_URL, type PetaBase } from "@/lib/main-wam/peta/base";
import { formatDistance, RADIUS_M, toLocal, type LocalPoint, type MapCenter } from "@/lib/main-wam/peta/geo";
import type { PlacedPlace } from "@/lib/main-wam/peta/places";
import { HOTEL_ID } from "@/lib/main-wam/peta/session-place";
import {
  clampView, clampZoom, detailed, focusOn, MAX_ZOOM, rubberBand, ruler, scaleAt, smallDots, stepZoom, strokeFactor, zoomAround,
  type MapSize, type MapView, type ScreenPoint,
} from "@/lib/main-wam/peta/view";
import { CATEGORY_ICON } from "./icons";
import type { LocationState } from "./useLocation";
import css from "./peta.module.css";

/*
 * The map (KONTRAK 47): the 3 km around the hotel, drawn here as SVG from the base file (roads, parks, water, buildings; OpenStreetMap
 * data), with the places as buttons on top. Dragging, pinching, the wheel, a double tap, + and -, the arrow keys: all of them change
 * a view (where the middle is, how far in) that lives in a ref and is written straight to the DOM on every frame, so a drag never
 * re-renders React. The view can never leave the circle (view.ts); past the edge it stretches a little and settles back.
 * Places are real buttons (keyboard, screen readers); a touch or a click on the map picks the nearest one within reach.
 */

export type PetaMapHandle = {
  /** Look at a point (a place, the person) with the point above the middle. */
  focus: (point: LocalPoint, z?: number) => void;
};

type Props = {
  base: PetaBase;
  center: MapCenter;
  /** The places to draw (the chosen category), nearest first. */
  places: PlacedPlace[];
  /** A place id, or "hotel". */
  selected: string | null;
  user: { point: LocalPoint; accuracy: number } | null;
  location: LocationState["kind"];
  outsideCount: number;
  onSelect: (id: string) => void;
  onLocation: () => void;
  onOutside: () => void;
  ref?: Ref<PetaMapHandle>;
};

const DRAG_START_PX = 6;
const CROWDED_PX = 12;
const RING_LABEL_METERS = [1000, 2000, 3000] as const;

const reduced = (element: Element | null) => (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) || !!element?.closest("[data-mw-reduce]");
const distance = (a: ScreenPoint, b: ScreenPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a: ScreenPoint, b: ScreenPoint): ScreenPoint => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const rulerText = (meters: number) => (meters >= 1000 ? `${meters / 1000} km` : `${meters} m`);

export function PetaMap({ base, center, places, selected, user, location, outsideCount, onSelect, onLocation, onOutside, ref }: Props) {
  const t = useT();
  const { lang } = useLang();
  const clipId = `peta-clip-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  const mapRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<SVGGElement>(null);
  const meRef = useRef<HTMLDivElement>(null);
  const rulerBarRef = useRef<HTMLSpanElement>(null);
  const rulerTextRef = useRef<HTMLSpanElement>(null);
  const pinEls = useRef(new Map<string, HTMLButtonElement>());
  const roadEls = useRef<(SVGTextElement | null)[]>([]);
  const ringEls = useRef<(SVGTextElement | null)[]>([]);

  const view = useRef<MapView>({ cx: 0, cy: 0, z: 1 });
  const size = useRef<MapSize>({ w: 0, h: 0 });
  const frame = useRef(0);
  const [ready, setReady] = useState(false);
  const [limits, setLimits] = useState({ canIn: true, canOut: false });
  const limitsRef = useRef(limits);

  /* Where the base file's own middle lies against the event's centre: 0 unless the hotel was replaced after the file was built. */
  const offset = useMemo(() => {
    const point = toLocal(center, base.pusat);
    return Math.hypot(point.x, point.y) > 1 ? point : { x: 0, y: 0 };
  }, [center, base.pusat]);
  const roads = useMemo(() => {
    const main = new Set(mainRoadNames(base));
    return base.nama.map(name => ({ text: name[0], x: name[1], y: name[2], angle: name[3] || 0, main: main.has(name) }));
  }, [base]);

  const latest = useRef({ places, user, offset, roads, selected });
  useLayoutEffect(() => { latest.current = { places, user, offset, roads, selected }; });

  /* ── drawing: one function writes the view to the DOM ── */
  const apply = useCallback(() => {
    const element = mapRef.current, group = groupRef.current, s = size.current;
    if (!element || !group || s.w < 10 || s.h < 10) return;
    const v = view.current, k = scaleAt(s, v.z), ox = s.w / 2, oy = s.h / 2;
    const sx = (x: number) => ox + (x - v.cx) * k, sy = (y: number) => oy + (y - v.cy) * k;
    const { places: drawn, user: me, offset: shift, roads: names, selected: chosen } = latest.current;

    group.setAttribute("transform", `translate(${ox} ${oy}) scale(${k}) translate(${-v.cx} ${-v.cy})`);
    const place = (id: string, point: LocalPoint) => {
      const pin = pinEls.current.get(id);
      if (!pin) return;
      const x = sx(point.x), y = sy(point.y);
      pin.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      pin.style.zIndex = String(id === chosen ? 5000 : id === HOTEL_ID ? 4000 : Math.max(1, Math.round(y) + 100));
    };
    for (const item of drawn) place(item.id, item.point);
    place(HOTEL_ID, { x: 0, y: 0 });

    if (meRef.current && me) {
      meRef.current.style.transform = `translate(${sx(me.point.x).toFixed(1)}px, ${sy(me.point.y).toFixed(1)}px)`;
      meRef.current.style.setProperty("--halo", `${Math.min(220, Math.max(36, 2 * me.accuracy * k)).toFixed(0)}px`);
    }
    ringEls.current.forEach((text, index) => {
      if (!text) return;
      const reach = RING_LABEL_METERS[index] * Math.SQRT1_2;
      text.setAttribute("x", sx(reach).toFixed(1));
      text.setAttribute("y", sy(-reach).toFixed(1));
    });
    roadEls.current.forEach((text, index) => {
      const name = names[index];
      if (!text || !name) return;
      const x = sx(name.x + shift.x), y = sy(name.y + shift.y);
      text.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${name.angle})`);
      text.style.visibility = x > 60 && x < s.w - 60 && y > 40 && y < s.h - 40 ? "visible" : "hidden";
    });

    element.toggleAttribute("data-zin", detailed(v.z));
    element.toggleAttribute("data-dots", smallDots(v.z, drawn.length));
    element.style.setProperty("--zw", strokeFactor(v.z).toFixed(2));
    const scale = ruler(s, v.z);
    if (rulerBarRef.current) rulerBarRef.current.style.width = `${scale.px.toFixed(0)}px`;
    if (rulerTextRef.current) rulerTextRef.current.textContent = rulerText(scale.meters);
    const next = { canIn: v.z < MAX_ZOOM - 0.05, canOut: v.z > 1.03 };
    if (next.canIn !== limitsRef.current.canIn || next.canOut !== limitsRef.current.canOut) { limitsRef.current = next; setLimits(next); }
  }, []);

  const animateTo = useCallback((target: MapView, ms = 280) => {
    cancelAnimationFrame(frame.current);
    const s = size.current;
    if (s.w < 10) return;
    const clamped = clampView(s, target), to: MapView = { cx: clamped.cx, cy: clamped.cy, z: clamped.z };
    if (!ms || reduced(mapRef.current)) { view.current = to; apply(); return; }
    const from = { ...view.current }, start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / ms), ease = 1 - Math.pow(1 - progress, 3);
      view.current = { cx: from.cx + (to.cx - from.cx) * ease, cy: from.cy + (to.cy - from.cy) * ease, z: from.z * Math.pow(to.z / from.z, ease) };
      apply();
      if (progress < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [apply]);

  const zoomStep = useCallback((direction: 1 | -1, anchor?: ScreenPoint) => {
    const s = size.current, v = view.current;
    animateTo(zoomAround(s, v, anchor ?? { x: s.w / 2, y: s.h / 2 }, stepZoom(v.z, direction)), 240);
  }, [animateTo]);

  useImperativeHandle(ref, () => ({
    focus: (point, z) => animateTo(focusOn(size.current, point, Math.max(view.current.z, z ?? 2.5), 0.2), 300),
  }), [animateTo]);

  /* The map's size: first measure and every change (rotation, the keyboard, a resized window). */
  useLayoutEffect(() => {
    const element = mapRef.current;
    if (!element) return;
    const measure = () => {
      const w = element.clientWidth, h = element.clientHeight;
      if (w === size.current.w && h === size.current.h) return;
      size.current = { w, h };
      const held = clampView(size.current, view.current);
      view.current = { cx: held.cx, cy: held.cy, z: held.z };
      setReady(w > 10 && h > 10);
      apply();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [apply]);

  /* What changed on screen (another category, a position, a selection): write the view again. */
  useLayoutEffect(() => { apply(); }, [apply, places, user, selected, offset, roads, ready]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  /* A place was chosen (a pin, a list row, a link): look at it, above where the sheet will cover. */
  useEffect(() => {
    if (!selected || !ready) return;
    const point = selected === HOTEL_ID ? { x: 0, y: 0 } : latest.current.places.find(item => item.id === selected)?.point;
    if (point) animateTo(focusOn(size.current, point, Math.max(view.current.z, 2.5), 0.2), 300);
  }, [selected, ready, animateTo]);

  /* The wheel zooms around the pointer; it needs a listener that may cancel the page's own scrolling. */
  useEffect(() => {
    const element = mapRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      cancelAnimationFrame(frame.current);
      const box = element.getBoundingClientRect();
      const factor = Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.0016));
      const next = clampView(size.current, zoomAround(size.current, view.current, { x: event.clientX - box.left, y: event.clientY - box.top }, view.current.z * factor));
      view.current = { cx: next.cx, cy: next.cy, z: next.z };
      apply();
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [apply]);

  /* ── touch, pen and mouse ── */
  const pointers = useRef(new Map<number, ScreenPoint>());
  const drag = useRef<{ id: number; start: ScreenPoint; view: MapView; moved: boolean } | null>(null);
  const pinch = useRef<{ d0: number; view: MapView; m0: ScreenPoint } | null>(null);
  const noClickUntil = useRef(0);
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);
  const lastPointerType = useRef("touch");

  const position = (event: { clientX: number; clientY: number }): ScreenPoint => {
    const box = mapRef.current?.getBoundingClientRect();
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
  };

  /** The place nearest to a touch, if one is within reach; `crowded` when a second one is almost as near. */
  const hit = (at: ScreenPoint): { id: string; crowded: boolean } | null => {
    const s = size.current, v = view.current, k = scaleAt(s, v.z);
    const reach = mapRef.current?.hasAttribute("data-dots") ? 18 : 26;
    let best: string | null = null, bestD = Infinity, secondD = Infinity;
    const consider = (id: string, point: LocalPoint) => {
      const d = Math.hypot(s.w / 2 + (point.x - v.cx) * k - at.x, s.h / 2 + (point.y - v.cy) * k - at.y);
      if (d < bestD) { secondD = bestD; bestD = d; best = id; } else if (d < secondD) secondD = d;
    };
    for (const item of latest.current.places) consider(item.id, item.point);
    consider(HOTEL_ID, { x: 0, y: 0 });
    return best !== null && bestD <= reach ? { id: best, crowded: secondD - bestD < CROWDED_PX } : null;
  };

  const tap = (at: ScreenPoint, kind: string) => {
    const found = hit(at);
    if (found) {
      // Pins on top of each other: zoom in first, so the next tap can tell them apart.
      if (found.crowded && view.current.z < MAX_ZOOM - 0.05) zoomStep(1, at);
      else onSelect(found.id);
      return;
    }
    if (kind === "mouse") return;
    const now = performance.now(), last = lastTap.current;
    if (last && now - last.at < 320 && Math.hypot(last.x - at.x, last.y - at.y) < 28) { lastTap.current = null; zoomStep(1, at); }
    else lastTap.current = { at: now, x: at.x, y: at.y };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest("[data-ctl]") || (event.pointerType === "mouse" && event.button !== 0)) return;
    lastPointerType.current = event.pointerType || "mouse";
    cancelAnimationFrame(frame.current);
    const at = position(event);
    pointers.current.set(event.pointerId, at);
    if (pointers.current.size === 1) {
      drag.current = { id: event.pointerId, start: at, view: { ...view.current }, moved: false };
      pinch.current = null;
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { d0: distance(a, b) || 1, view: { ...view.current }, m0: middle(a, b) };
      drag.current = null;
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* the pointer is gone */ }
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    const at = position(event), s = size.current;
    pointers.current.set(event.pointerId, at);
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()], p = pinch.current, m = middle(a, b);
      const z = clampZoom((p.view.z * distance(a, b)) / p.d0), k0 = scaleAt(s, p.view.z), k1 = scaleAt(s, z);
      const wx = p.view.cx + (p.m0.x - s.w / 2) / k0, wy = p.view.cy + (p.m0.y - s.h / 2) / k0;
      noClickUntil.current = performance.now() + 350;
      view.current = rubberBand(s, { cx: wx - (m.x - s.w / 2) / k1, cy: wy - (m.y - s.h / 2) / k1, z });
      apply();
      return;
    }
    const d = drag.current;
    if (d && d.id === event.pointerId) {
      const dx = at.x - d.start.x, dy = at.y - d.start.y;
      if (!d.moved) {
        if (Math.hypot(dx, dy) < DRAG_START_PX) return;
        d.moved = true;
        mapRef.current?.setAttribute("data-drag", "");
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* the pointer is gone */ }
      }
      const k = scaleAt(s, d.view.z);
      view.current = rubberBand(s, { cx: d.view.cx - dx / k, cy: d.view.cy - dy / k, z: d.view.z });
      apply();
    }
  };

  const onPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.delete(event.pointerId);
    const hadPinch = !!pinch.current;
    if (pinch.current && pointers.current.size < 2) {
      pinch.current = null;
      noClickUntil.current = performance.now() + 350;
      animateTo(view.current, 240);
    }
    const d = drag.current;
    if (d && d.id === event.pointerId) {
      drag.current = null;
      mapRef.current?.removeAttribute("data-drag");
      if (d.moved) { noClickUntil.current = performance.now() + 350; animateTo(view.current, 240); }
    }
    void hadPinch;
  };

  const onMapClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (performance.now() <= noClickUntil.current) return;
    if ((event.target as Element).closest("button, [data-ctl]")) return;
    tap(position(event), lastPointerType.current);
  };

  const onDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest("[data-ctl]")) return;
    zoomStep(1, position(event));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const s = size.current, v = view.current, step = (Math.min(s.w, s.h) * 0.25) / scaleAt(s, v.z);
    const move: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const by = move[event.key];
    if (by) { event.preventDefault(); animateTo({ cx: v.cx + by[0], cy: v.cy + by[1], z: v.z }, 160); return; }
    if (event.key === "+" || event.key === "=") { event.preventDefault(); zoomStep(1); }
    else if (event.key === "-" || event.key === "_") { event.preventDefault(); zoomStep(-1); }
  };

  const shifted = offset.x !== 0 || offset.y !== 0;
  const locationLabel = location === "active" ? t("peta.loc.buttonActive") : t("peta.loc.button");

  return <div className={css.card}>
    <div ref={mapRef} className={css.map} tabIndex={0} role="group" aria-roledescription={lang === "en" ? "map" : "peta"} aria-label={t("peta.map.label")}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onClick={onMapClick} onDoubleClick={onDoubleClick} onKeyDown={onKeyDown}>
      <svg className={css.svg} aria-hidden focusable="false">
        <defs><clipPath id={clipId}><circle r={RADIUS_M} /></clipPath></defs>
        <g ref={groupRef}>
          <circle className={css.land} r={RADIUS_M} />
          <g clipPath={`url(#${clipId})`}>
            <g transform={shifted ? `translate(${offset.x.toFixed(1)} ${offset.y.toFixed(1)})` : undefined}>
              <path className={css.water} d={base.d.air} />
              <path className={css.park} d={base.d.taman} />
              <path className={css.building} d={base.d.bgn} />
              <path className={css.stream} d={base.d.sg} />
              <path className={css.road3} d={base.d.j3} />
              <path className={css.casing2} d={base.d.j2} />
              <path className={css.road2} d={base.d.j2} />
              <path className={css.casing1} d={base.d.j1} />
              <path className={css.road1} d={base.d.j1} />
            </g>
          </g>
          <circle className={css.ring} r={1000} />
          <circle className={css.ring} r={2000} />
          <circle className={cx(css.ring, css.ringEdge)} r={RADIUS_M} />
        </g>
      </svg>
      <svg className={cx(css.svg, css.labels)} aria-hidden focusable="false">
        {RING_LABEL_METERS.map((meters, index) => <text key={meters} ref={element => { ringEls.current[index] = element; }} className={cx(css.label, css.ringLabel)}>{index + 1} km</text>)}
        {roads.map((road, index) => <text key={`${road.text}-${index}`} ref={element => { roadEls.current[index] = element; }} className={cx(css.label, !road.main && css.minorLabel)}>{road.text}</text>)}
      </svg>

      <div className={css.pins}>
        {places.map(place => {
          const Icon = CATEGORY_ICON[place.category];
          return <button key={place.id} type="button" ref={element => { if (element) pinEls.current.set(place.id, element); else pinEls.current.delete(place.id); }}
            className={cx(css.pin, css[`cat_${place.category}`], selected === place.id && css.pinSelected)}
            aria-label={t("peta.list.row", { name: place.name, category: t(`peta.catFull.${place.category}`), distance: formatDistance(lang, place.meters), min: place.minutes })}
            onClick={() => { if (performance.now() > noClickUntil.current) onSelect(place.id); }}>
            <span className={css.dot}><Icon aria-hidden /></span>
          </button>;
        })}
        <button type="button" ref={element => { if (element) pinEls.current.set(HOTEL_ID, element); else pinEls.current.delete(HOTEL_ID); }}
          className={cx(css.pin, css.pinHotel, selected === HOTEL_ID && css.pinSelected)} aria-label={`${center.name}, ${t("peta.hotel.kicker")}`} onClick={() => { if (performance.now() > noClickUntil.current) onSelect(HOTEL_ID); }}>
          <span className={css.hotelBox}><Hotel aria-hidden /></span>
          <span className={css.hotelTag}>{t("peta.hotel.tag")}</span>
        </button>
        {user && <div ref={meRef} className={css.me} role="img" aria-label={t("peta.loc.accuracy", { meters: user.accuracy })} />}
      </div>

      <div className={css.controls} data-ctl>
        <button type="button" className={css.outsidePill} onClick={onOutside}>
          <ExternalLink aria-hidden />
          <span>{t("peta.outside.title")}</span>
          <b>{outsideCount}</b>
        </button>
        <div className={css.rightControls}>
          <div className={css.zoom}>
            <button type="button" className={css.ctl} onClick={() => zoomStep(1)} disabled={!limits.canIn} aria-label={t("peta.zoomIn")}><Plus aria-hidden /></button>
            <button type="button" className={css.ctl} onClick={() => zoomStep(-1)} disabled={!limits.canOut} aria-label={t("peta.zoomOut")}><Minus aria-hidden /></button>
          </div>
          <button type="button" className={cx(css.ctl, css.locate, location === "active" && css.locateOn, location === "finding" && css.locateBusy)}
            onClick={onLocation} aria-label={locationLabel} aria-busy={location === "finding" || undefined}>
            <LocateFixed aria-hidden />
          </button>
        </div>
      </div>
    </div>
    <div className={css.foot}>
      <span className={css.scale} aria-hidden><span ref={rulerBarRef} className={css.scaleBar} /><span ref={rulerTextRef} /></span>
      <span className={css.attrib}>{t("peta.attrib.lead")}{" "}<a href={OSM_COPYRIGHT_URL} target="_blank" rel="noopener noreferrer">{t("peta.attrib.link")}</a></span>
    </div>
  </div>;
}
