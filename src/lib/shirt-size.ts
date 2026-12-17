/*
 * Ukuran kaos: the chart the vendor gave (17 Des 2026) and the little maths the size picker needs.
 * Every number is in centimetres. Nothing here stores anything; where the choice is kept is decided
 * when the picker is wired into an app.
 */

export type ShirtSize = { size: string; panjang: number; lebar: number; lengan: number };

/** Smallest to largest, as the vendor lists them. Each column only grows, which the test checks. */
export const SHIRT_CHART: readonly ShirtSize[] = [
  { size: "XS", panjang: 67, lebar: 47, lengan: 19 },
  { size: "S", panjang: 70, lebar: 49, lengan: 20 },
  { size: "M", panjang: 72, lebar: 51, lengan: 21 },
  { size: "L", panjang: 74, lebar: 54, lengan: 24 },
  { size: "XL", panjang: 76, lebar: 56, lengan: 25 },
  { size: "XXL", panjang: 78, lebar: 58, lengan: 27 },
  { size: "XXXL", panjang: 80, lebar: 60, lengan: 29 },
];

export const shirtSizeOf = (size: string | null | undefined): ShirtSize | null => SHIRT_CHART.find(row => row.size === size) ?? null;

/** What a person can type when comparing with a shirt that fits them. */
export const MEASURE_RANGE = { min: 30, max: 90 } as const;
export const isMeasure = (value: number): boolean => Number.isFinite(value) && value >= MEASURE_RANGE.min && value <= MEASURE_RANGE.max;

export type NearestSize = { size: ShirtSize; gapLebar: number; gapPanjang: number | null };

/**
 * The size closest to a shirt the person already likes. The width counts first; the length, when
 * given, is added to the gap. A tie goes to the larger size: a shirt a little loose is easier to wear
 * than one a little tight. Returns null when the width is not a plausible measure.
 */
export function nearestShirtSize(input: { lebar: number; panjang?: number | null }): NearestSize | null {
  if (!isMeasure(input.lebar)) return null;
  const length = input.panjang != null && isMeasure(input.panjang) ? input.panjang : null;
  let best: NearestSize | null = null;
  let bestGap = Infinity;
  for (const size of SHIRT_CHART) {
    const gapLebar = Math.abs(size.lebar - input.lebar);
    const gapPanjang = length == null ? null : Math.abs(size.panjang - length);
    const gap = gapLebar + (gapPanjang ?? 0);
    if (gap <= bestGap) { best = { size, gapLebar, gapPanjang }; bestGap = gap; }
  }
  return best;
}

/* ── The drawing ──────────────────────────────────────────────────────────────────────────── */

/** One measure drawn on the shirt: a line with end ticks, and where its label sits. */
export type ShirtDimension = { key: "panjang" | "lebar" | "lengan"; line: string; labelX: number; labelY: number; label: string };
export type ShirtShape = { viewBox: string; width: number; height: number; outline: string; dimensions: ShirtDimension[] };

const CX = 66;
const TOP = 14;
const VIEW_W = 134;
const VIEW_H = 102;
const SLEEVE_ANGLE = Math.PI / 6;
const TICK = 2.4;

type Point = { x: number; y: number };
const mirror = (p: Point): Point => ({ x: 2 * CX - p.x, y: p.y });
const at = (p: Point) => `${round(p.x)} ${round(p.y)}`;
function round(value: number): number { return Math.round(value * 100) / 100; }

/** A measuring line from a to b with a short tick across each end. */
function measure(a: Point, b: Point): string {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const nx = -(b.y - a.y) / length * TICK;
  const ny = (b.x - a.x) / length * TICK;
  return `M${at(a)}L${at(b)}M${at({ x: a.x - nx, y: a.y - ny })}L${at({ x: a.x + nx, y: a.y + ny })}M${at({ x: b.x - nx, y: b.y - ny })}L${at({ x: b.x + nx, y: b.y + ny })}`;
}

/**
 * A flat t-shirt drawn from the three measures, in centimetres, so a bigger size really is a bigger
 * shirt. `chart` null draws a middle shirt with the names of the measures but no numbers.
 */
export function shirtShape(chart: ShirtSize | null): ShirtShape {
  const row = chart ?? shirtSizeOf("M") as ShirtSize;
  const half = row.lebar / 2;
  const neck = 8;
  const dip = 4.5;
  const shoulder: Point = { x: CX - half - 1, y: TOP + 4 };
  const reach = { x: Math.cos(SLEEVE_ANGLE) * row.lengan, y: Math.sin(SLEEVE_ANGLE) * row.lengan };
  const outer: Point = { x: shoulder.x - reach.x, y: shoulder.y + reach.y };
  const cuff = row.lengan * 0.6 + 6;
  const under: Point = { x: outer.x + cuff * Math.sin(SLEEVE_ANGLE), y: outer.y + cuff * Math.cos(SLEEVE_ANGLE) };
  const pit: Point = { x: CX - half, y: TOP + row.panjang * 0.3 };
  const hem: Point = { x: CX - half, y: TOP + row.panjang };

  const outline = `M${at({ x: CX - neck, y: TOP })}L${at(shoulder)}L${at(outer)}L${at(under)}L${at(pit)}L${at(hem)}L${at(mirror(hem))}L${at(mirror(pit))}`
    + `L${at(mirror(under))}L${at(mirror(outer))}L${at(mirror(shoulder))}L${at({ x: CX + neck, y: TOP })}Q${at({ x: CX, y: TOP + dip * 2 })} ${at({ x: CX - neck, y: TOP })}Z`;

  const unit = (value: number) => (chart ? ` ${value}` : "");
  const lengthX = CX - neck - 5;
  const widthY = pit.y + 4;
  const normal = { x: Math.sin(SLEEVE_ANGLE), y: -Math.cos(SLEEVE_ANGLE) };
  const sleeveFrom: Point = { x: mirror(shoulder).x + normal.x * 3, y: shoulder.y + normal.y * 3 };
  const sleeveTo: Point = { x: sleeveFrom.x + reach.x, y: sleeveFrom.y + reach.y };

  return {
    viewBox: `0 0 ${VIEW_W} ${VIEW_H}`, width: VIEW_W, height: VIEW_H, outline,
    dimensions: [
      { key: "panjang", line: measure({ x: lengthX, y: TOP }, { x: lengthX, y: TOP + row.panjang }), labelX: lengthX, labelY: TOP + row.panjang * 0.72, label: `Panjang${unit(row.panjang)}` },
      { key: "lebar", line: measure({ x: CX - half, y: widthY }, { x: CX + half, y: widthY }), labelX: CX + 9, labelY: widthY, label: `Lebar${unit(row.lebar)}` },
      { key: "lengan", line: measure(sleeveFrom, sleeveTo), labelX: (sleeveFrom.x + sleeveTo.x) / 2 + normal.x * 7.5, labelY: (sleeveFrom.y + sleeveTo.y) / 2 + normal.y * 7.5, label: `Lengan${unit(row.lengan)}` },
    ],
  };
}
