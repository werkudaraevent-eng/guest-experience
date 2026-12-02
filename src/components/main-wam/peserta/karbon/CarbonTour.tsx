"use client";

import { useEffect, useRef, useState } from "react";
import type { MessageKey } from "@/lib/main-wam/i18n";
import { TOUR_STEPS, tourStepsFor, type TourStep } from "@/lib/main-wam/peserta/carbon-training";
import { useT } from "@/components/main-wam/i18n";
import { Button, SegmentDots } from "@/components/main-wam/ui";
import { markTourSeen, tourSeen } from "./tour-state";
import css from "./tour.module.css";

/** The class a part of the screen takes to be a stop of the tour (`data-tour="angka"`, ...). */
export const tourTarget = css.target;

const SELECTOR = (step: TourStep) => `[data-tour="${step}"]`;

/**
 * The first-time tour of the Jejak karbon screen (KONTRAK 44): up to four short stops ("Ini angka kamu", "Ketuk ubin untuk mengisi",
 * "Rincian menjelaskan angkanya", "Panduan lengkap di sini"), shown once on this phone and again when asked ("Lihat tur lagi" in the
 * guide). It is a card at the bottom, not a cover: the page stays usable and scrollable, nothing is dimmed, and the form works
 * the whole time. A ring marks the part being talked about. A stop whose part is not on the screen (a person with nothing counted
 * yet has no card or tiles) is left out. Skippable at any time ("Lewati tur", Esc on the card); Esc and focus follow the card, whose
 * title takes focus at each stop so a screen reader reads it; under reduced motion the page does not scroll smoothly.
 *
 * `mode`: "auto" starts when this phone has not seen it; a number starts at that stop and writes nothing (previews, tests).
 */
export function CarbonTour({ mode = "auto" }: { mode?: "auto" | number }) {
  const t = useT();
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [index, setIndex] = useState(0);
  const title = useRef<HTMLHeadingElement>(null);

  // Starts after the screen is drawn: it looks at which parts are there. Storage is the browser's, so only after hydration.
  useEffect(() => {
    if (mode === "auto" && tourSeen()) return;
    const present = Object.fromEntries(TOUR_STEPS.map(step => [step, !!document.querySelector(SELECTOR(step))])) as Record<TourStep, boolean>;
    const list = tourStepsFor(present);
    if (!list.length) return;
    if (mode === "auto") markTourSeen();
    // Starting once, after hydration (the server cannot see storage or the drawn parts).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSteps(list);
    setIndex(typeof mode === "number" ? Math.min(Math.max(Math.round(mode), 0), list.length - 1) : 0);
  }, [mode]);

  const step = steps[index];

  // The ring and the scroll follow the stop; the title is read out.
  useEffect(() => {
    if (!step) return;
    const target = document.querySelector<HTMLElement>(SELECTOR(step));
    document.querySelectorAll("[data-tour-on]").forEach(element => element.removeAttribute("data-tour-on"));
    if (target) {
      target.setAttribute("data-tour-on", "");
      const calm = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      target.scrollIntoView?.({ block: "start", behavior: calm ? "auto" : "smooth" });
    }
    title.current?.focus({ preventScroll: true });
    return () => { document.querySelectorAll("[data-tour-on]").forEach(element => element.removeAttribute("data-tour-on")); };
  }, [step]);

  if (!step) return null;
  const last = index === steps.length - 1;
  const end = () => setSteps([]);

  return <section className={css.card} role="region" aria-label={t("karbonGuide.tour.label")} onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); end(); } }}>
    <div className={css.top}>
      <span className={css.count}>{t("karbonGuide.tour.count", { n: index + 1, total: steps.length })}</span>
      <SegmentDots total={steps.length} current={index + 1} done={index} label={t("karbonGuide.tour.count", { n: index + 1, total: steps.length })} />
    </div>
    <h2 ref={title} tabIndex={-1} className={css.title}>{t(`karbonGuide.tour.${step}.title` as MessageKey, tourWords(t))}</h2>
    <p className={css.text}>{t(`karbonGuide.tour.${step}.text` as MessageKey, tourWords(t))}</p>
    <div className={css.actions}>
      <Button variant="text" size="m" onClick={end}>{t("karbonGuide.tour.skip")}</Button>
      <Button size="m" onClick={() => (last ? end() : setIndex(index + 1))}>{last ? t("karbonGuide.tour.done") : t("karbonGuide.tour.next")}</Button>
    </div>
  </section>;
}

/** The names of the tiles as the screen writes them. */
function tourWords(t: ReturnType<typeof useT>) {
  return {
    trip: t("peserta.carbon.form.trip"), room: t("peserta.carbon.form.room"), meals: t("peserta.carbon.form.meals"),
    bottles: t("peserta.carbon.form.bottles"), laptop: t("peserta.carbon.form.laptop"), phone: t("peserta.carbon.form.phone"),
    save: t("peserta.carbon.form.save"), all: t("peserta.carbon.all.title"),
  };
}
