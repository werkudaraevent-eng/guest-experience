"use client";

import { useEffect, useRef, type RefObject } from "react";

/*
 * The Timeline stays at the post someone comments on (owner, 31 Dec 2026: "scroll nya ke atas ke foto lain tapi koment tetap ke
 * koment tersebut"). A phone's keyboard lies over the page without making it shorter: a bar fixed to the bottom ends up
 * behind it, and the phone moves the page by itself to show the field, so another photo stood above the comment being
 * written. New posts that arrive at the top push the page down too (Safari does not hold its place).
 */

/** Smaller moves than this are rounding, not a page that went elsewhere. */
const SLACK = 2;
/** The keyboard leaves, and Back gives its step back, a moment after the sheet has closed. */
const AFTER_CLOSE_MS = 400;

const moveBy = (top: number) => { if (Math.abs(top) > SLACK) window.scrollBy({ top, behavior: "instant" }); };

/** Calls `place` whenever the page or the part of it above the keyboard moved. */
function watch(place: () => void): () => void {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", place);
  viewport?.addEventListener("scroll", place);
  window.addEventListener("scroll", place, { passive: true });
  return () => {
    viewport?.removeEventListener("resize", place);
    viewport?.removeEventListener("scroll", place);
    window.removeEventListener("scroll", place);
  };
}

/** How much of the screen's bottom the keyboard covers, measured at a bar that stands at that bottom (0: none, or zoomed in by hand). */
function coveredBelow(bar: HTMLElement): number {
  const viewport = window.visualViewport;
  if (!viewport || viewport.scale > 1.01) return 0;
  bar.style.bottom = "0px";
  return Math.max(0, Math.round(bar.getBoundingClientRect().bottom - viewport.offsetTop - viewport.height));
}

/**
 * While `active` (the post written to): the typing bar stands on the keyboard and `rowRef` (that post's "Tulis komentar") right
 * above the bar. Without a keyboard the page moves only when the bar would cover the row. `items`: the list, which may change meanwhile.
 */
export function useWriteAbove({ active, barRef, rowRef, roomRef, items }: {
  active: string | null;
  barRef: RefObject<HTMLElement | null>;
  rowRef: RefObject<HTMLElement | null>;
  /** Gets `--write-room`: space under the last post, so its row can come above the bar too. */
  roomRef: RefObject<HTMLElement | null>;
  items: unknown;
}): void {
  const place = useRef<(() => void) | null>(null);
  useEffect(() => {
    const barNode = barRef.current, rowNode = rowRef.current, roomNode = roomRef.current;
    if (!active || !barNode || !rowNode) return;
    const put = () => {
      if (!rowNode.isConnected) return;
      const covered = coveredBelow(barNode);
      barNode.style.bottom = `${covered}px`;
      roomNode?.style.setProperty("--write-room", `${covered + barNode.offsetHeight}px`);
      const under = rowNode.getBoundingClientRect().bottom - barNode.getBoundingClientRect().top;
      if (covered > 0 || under > 0) moveBy(under);
    };
    place.current = put;
    put();
    const stop = watch(put);
    return () => { stop(); place.current = null; roomNode?.style.removeProperty("--write-room"); };
  }, [active, barRef, rowRef, roomRef]);
  useEffect(() => { place.current?.(); }, [items]);
}

/** While `active` (the post whose comments are open in a sheet) and just after: that post stays where it was on the screen. */
export function useHoldPost({ active, feedRef, items }: { active: string | null; feedRef: RefObject<HTMLElement | null>; items: unknown }): void {
  const place = useRef<(() => void) | null>(null);
  const letGo = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (!active) return;
    letGo.current?.();
    const post = Array.from(feedRef.current?.querySelectorAll<HTMLElement>("[data-photo]") ?? []).find(node => node.dataset.photo === active);
    if (!post) return;
    const top = post.getBoundingClientRect().top;
    const put = () => { if (post.isConnected) moveBy(post.getBoundingClientRect().top - top); };
    place.current = put;
    const stop = watch(put);
    let timer = 0;
    const end = () => {
      window.clearTimeout(timer);
      stop();
      window.removeEventListener("pointerdown", end, true);
      window.removeEventListener("wheel", end, true);
      if (place.current === put) place.current = null;
      if (letGo.current === end) letGo.current = null;
    };
    return () => {
      // The page itself went: nothing to hold.
      if (!post.isConnected) { end(); return; }
      put();
      letGo.current = end;
      timer = window.setTimeout(end, AFTER_CLOSE_MS);
      // The person moves on by hand: theirs from here.
      window.addEventListener("pointerdown", end, true);
      window.addEventListener("wheel", end, { capture: true, passive: true });
    };
  }, [active, feedRef]);
  useEffect(() => { place.current?.(); }, [items]);
  useEffect(() => () => letGo.current?.(), []);
}
