import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, LayoutGrid } from "lucide-react";
import { Skeleton } from "@/components/main-wam/ui";
import { number, t } from "@/lib/main-wam/i18n";
import { miniMosaic, mosaicText, paletteIndex } from "@/lib/main-wam/momen/mosaic";
import { mainWamPath } from "@/lib/routes";
import type { MainWamContext } from "@/lib/server/main-wam/gate";
import { readLang } from "@/lib/server/main-wam/lang";
import { mosaicSummary, type MosaicSummary } from "@/lib/server/main-wam/momen/mosaic";
import css from "./beranda-mozaik.module.css";

/**
 * P01: the Mozaik WAM 2026 part of the Momen card on Beranda (module Mozaik; the page only passes it while the module
 * is on), owner agen B: a preview of the mosaic (the event's letters, the cells that already hold a photo lit) and
 * "842 dari 1.200 foto · 8 fotomu"; the cells that light up are the progress, so there is no bar beside them. It is its own
 * link, to the Mozaik page. Theme tokens only (no fixed dark colours). Hidden while the mosaic is not ready. It streams by itself: the photos above never wait for it.
 */
export function BerandaMozaik(props: MozaikProps) {
  return <Suspense fallback={<MozaikPartSkeleton />}><Mozaik {...props} /></Suspense>;
}

type MozaikProps = { context: MainWamContext; now: Date };
async function Mozaik({ context, now }: MozaikProps) {
  const summary = await mosaicSummary(context, now).catch(() => null);
  if (!summary?.migrated) return null;
  const lang = await readLang();
  return <MozaikPart summary={summary} text={mosaicText(context.settings.event.name)}
    title={t(lang, "momen.mos.title", { name: context.settings.event.name })}
    filled={number(lang, summary.filled)}
    rest={[t(lang, "momen.moz.of", { total: number(lang, summary.total) }), summary.mine > 0 ? t(lang, "momen.moz.mine", { n: number(lang, summary.mine) }) : ""].filter(Boolean).join(" · ")} />;
}

/** The part while it is read: as tall as the real one, so nothing below it moves. */
export function MozaikPartSkeleton() {
  return <div className={css.part} aria-hidden>
    <span className={css.row}>
      <LayoutGrid className={css.icon} />
      <span className={css.words}><span className={css.name}><Skeleton width="50%" /></span><span className={css.counts}><Skeleton width="70%" /></span></span>
    </span>
    <span className={css.preview}><Skeleton shape="block" height="100%" /></span>
  </div>;
}

/** The part itself (also for previews): a hairline, then one link. `filled` and `rest` are already in the language's number style. */
export function MozaikPart({ summary, title, filled, rest, text }: { summary: MosaicSummary; title: string; filled: string; rest: string; text?: string }) {
  return <Link href={mainWamPath.mosaic()} className={css.part}>
    <span className={css.row}>
      <LayoutGrid aria-hidden className={css.icon} />
      <span className={css.words}><span className={css.name}>{title}</span><span className={css.counts}><b>{filled}</b> {rest}</span></span>
      <ChevronRight aria-hidden className={css.chevron} />
    </span>
    <MosaicPreview summary={summary} text={text} />
  </Link>;
}

/**
 * The mosaic in small (the prototype's mosaic(54, 9)): the event's text on ONE long line of a 54 × 9 grid, the letters' cells each
 * in a colour of the palette (full where a photo already is, pale where not), the cells around them a very faint grid.
 * Its own mapping (miniMosaic), apart from the big grid. Decorative.
 */
export function MosaicPreview({ summary, text }: { summary: Pick<MosaicSummary, "columns" | "rows" | "cells" | "filledCells">; text?: string }) {
  const mini = miniMosaic(summary, text);
  const off: string[] = [];
  const on: string[][] = Array.from({ length: 8 }, () => []);
  const dim: string[][] = Array.from({ length: 8 }, () => []);
  for (let index = 0; index < mini.columns * mini.rows; index++) {
    const square = `M${index % mini.columns} ${Math.floor(index / mini.columns)}h.92v.92h-.92z`;
    if (mini.cells[index] === ".") off.push(square);
    else (mini.lit.has(index) ? on : dim)[paletteIndex(index)].push(square);
  }
  return <svg className={css.preview} viewBox={`0 0 ${mini.columns} ${mini.rows}`} preserveAspectRatio="xMidYMid meet" aria-hidden focusable="false">
    <path className={css.off} d={off.join("")} />
    {dim.map((path, n) => path.length > 0 && <path key={`d${n}`} className={css.dim} style={{ fill: `var(--mw-mosaic-${n + 1})` }} d={path.join("")} />)}
    {on.map((path, n) => path.length > 0 && <path key={`o${n}`} className={css.on} style={{ fill: `var(--mw-mosaic-${n + 1})` }} d={path.join("")} />)}
  </svg>;
}
