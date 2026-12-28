"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Minus, Plus, X } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { useModal } from "@/components/main-wam/ui/useModal";
import { clampPan, zoomAt, ZOOM_MAX, type Box, type View } from "@/lib/main-wam/zoom";
import css from "./zoom.module.css";

/*
 * One picture over the whole screen, enlarged with two fingers, a double tap, the wheel or the buttons, and
 * moved with one finger. The app itself never zooms (owner, 24 Dec 2026), so the picture does it here.
 */

export type ZoomImage = { src: string; alt: string; width: number; height: number };
type Point = { x: number; y: number };

export function ZoomView({ image, onClose }: { image: ZoomImage | null; onClose: () => void }) {
  const { dialogRef, titleRef, onKeyDown, onCancel } = useModal({ open: !!image, onClose });
  return <dialog ref={dialogRef} aria-modal="true" aria-label={image?.alt} className={css.dialog} onKeyDown={onKeyDown} onCancel={onCancel}>
    {image && <Stage key={image.src} image={image} onClose={onClose} titleRef={titleRef} />}
  </dialog>;
}

function Stage({ image, onClose, titleRef }: { image: ZoomImage; onClose: () => void; titleRef: React.RefObject<HTMLHeadingElement | null> }) {
  const t = useT();
  const stage = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ z: 1, x: 0, y: 0 });
  const live = useRef(view);
  const fingers = useRef(new Map<number, Point>());
  const lastTap = useRef<{ at: number; x: number; y: number } | null>(null);
  const moved = useRef(false);

  const box = (): Box => {
    const element = stage.current!;
    const w = element.clientWidth, h = element.clientHeight;
    const fit = Math.min(w / image.width, h / image.height);
    return { w, h, iw: image.width * fit, ih: image.height * fit };
  };
  const put = (next: View) => { live.current = clampPan(box(), next); setView(live.current); };
  /** A point measured from the middle of the stage. */
  const at = (event: { clientX: number; clientY: number }): Point => {
    const rect = stage.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
  };
  const step = (factor: number) => put(zoomAt(live.current, live.current.z * factor, { x: 0, y: 0 }));

  // The wheel has to be able to stop the page's own scrolling, which React's listener cannot.
  useEffect(() => {
    const element = stage.current!;
    const wheel = (event: WheelEvent) => { event.preventDefault(); put(zoomAt(live.current, live.current.z * Math.exp(-event.deltaY / 400), at(event))); };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- put and at only read refs and this picture, which is this component's key
  }, []);

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    if (!fingers.current.size) moved.current = false;
    fingers.current.set(event.pointerId, at(event));
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const before = fingers.current.get(event.pointerId);
    if (!before) return;
    const now = at(event);
    const other = [...fingers.current.entries()].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const spread = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const mid = { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 };
      const zoomed = zoomAt(live.current, live.current.z * spread(now, other) / spread(before, other), mid);
      put({ ...zoomed, x: zoomed.x + (now.x - before.x) / 2, y: zoomed.y + (now.y - before.y) / 2 });
      moved.current = true;
    } else if (moved.current || Math.hypot(now.x - before.x, now.y - before.y) > 4) {
      moved.current = true;
      put({ ...live.current, x: live.current.x + now.x - before.x, y: live.current.y + now.y - before.y });
    } else return;
    fingers.current.set(event.pointerId, now);
  }
  function up(event: ReactPointerEvent<HTMLDivElement>) {
    if (!fingers.current.delete(event.pointerId) || moved.current || event.type === "pointercancel") return;
    const point = at(event), last = lastTap.current;
    if (last && event.timeStamp - last.at < 320 && Math.hypot(last.x - point.x, last.y - point.y) < 28) {
      lastTap.current = null;
      put(live.current.z > 1.05 ? { z: 1, x: 0, y: 0 } : zoomAt(live.current, 2.5, point));
    } else lastTap.current = { at: event.timeStamp, ...point };
  }

  return <div className={css.frame}>
    <h2 ref={titleRef} tabIndex={-1} className={css.title}>{image.alt}</h2>
    <button type="button" className={css.close} onClick={onClose} aria-label={t("makan.zoomClose")}><X aria-hidden /></button>
    <div ref={stage} className={css.stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a static file, shown as large as it is */}
      <img src={image.src} alt={image.alt} width={image.width} height={image.height} draggable={false} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }} />
    </div>
    <div className={css.tools}>
      <button type="button" onClick={() => step(1 / 1.6)} disabled={view.z <= 1} aria-label={t("makan.zoomOut")}><Minus aria-hidden /></button>
      <button type="button" onClick={() => step(1.6)} disabled={view.z >= ZOOM_MAX} aria-label={t("makan.zoomIn")}><Plus aria-hidden /></button>
    </div>
  </div>;
}
