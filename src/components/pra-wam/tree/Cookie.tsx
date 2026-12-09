import type { CookieKind } from "@/lib/pra-wam/tree-lighting";

/**
 * Christmas symbols (Christmas Tree Lighting), drawn in one colour like a gold or ivory ornament
 * (3 Des 2026: the colourful drawings looked childish). The shape takes `currentColor`; its details
 * are cut out in `--cut`, the colour behind it (the plate on the wheel, the card on the TV).
 * Decoration only: the symbol's name is always in text beside it.
 */
export function Cookie({ kind, size = 56 }: { kind: CookieKind; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden focusable="false">{SHAPES[kind]}</svg>;
}

const CUT = "var(--cut, #10201b)";
const cut = { stroke: CUT, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;

const SHAPES: Record<CookieKind, React.ReactNode> = {
  jahe: <g>
    <path d="M32 6a9 9 0 0 1 6.2 15.5c4.6 1.1 8.4 2.8 12 3.6 3.6.9 4 6.4.2 7.2-3 .6-6.2-.3-8.4-.4l.9 7.2 7.6 12.6c2 3.4-2.2 6.8-5 4l-8.6-9.6c-1.6-1.6-3.2-1.6-4.8 0l-8.6 9.6c-2.8 2.8-7-.6-5-4l7.6-12.6.9-7.2c-2.2.1-5.4 1-8.4.4-3.8-.8-3.4-6.3.2-7.2 3.6-.8 7.4-2.5 12-3.6A9 9 0 0 1 32 6Z" fill="currentColor" />
    <circle cx="28.6" cy="13.6" r="1.4" fill={CUT} /><circle cx="35.4" cy="13.6" r="1.4" fill={CUT} />
    <path d="M28.5 18q3.5 2.4 7 0" strokeWidth="1.4" {...cut} />
    <circle cx="32" cy="28" r="1.6" fill={CUT} /><circle cx="32" cy="34" r="1.6" fill={CUT} />
    <path d="M16 27.5l2-1.6 2 1.6 2-1.6M42 27.5l2-1.6 2 1.6 2-1.6M21 50l2-1.4 2 1.4M39 50l2-1.4 2 1.4" strokeWidth="1.3" {...cut} />
  </g>,
  pohon: <g>
    <path d="M32 8 16 30h7L13 46h15v8h8v-8h15L41 30h7Z" fill="currentColor" />
    <path d="m32 1.5 1.6 3.4 3.6.4-2.7 2.5.7 3.6-3.2-1.8-3.2 1.8.7-3.6-2.7-2.5 3.6-.4Z" fill="currentColor" />
    <path d="M24 30q8 4 16-1M19 45q13 5 26-1" strokeWidth="1.4" strokeDasharray=".1 4" {...cut} />
    <circle cx="28" cy="23" r="1.6" fill={CUT} /><circle cx="37" cy="37" r="1.6" fill={CUT} />
  </g>,
  mahkota: <g>
    <path d="M9 46 7 21l15 11 10-18 10 18 15-11-2 25Z" fill="currentColor" />
    <circle cx="7" cy="18.5" r="3.4" fill="currentColor" /><circle cx="32" cy="10.5" r="3.8" fill="currentColor" /><circle cx="57" cy="18.5" r="3.4" fill="currentColor" />
    <rect x="9" y="48.5" width="46" height="9" rx="2" fill="currentColor" />
    <path d="M22 41q10 5 20 0" strokeWidth="1.4" {...cut} />
    <circle cx="20" cy="53" r="1.9" fill={CUT} /><circle cx="32" cy="53" r="1.9" fill={CUT} /><circle cx="44" cy="53" r="1.9" fill={CUT} />
  </g>,
  hadiah: <g>
    <rect x="7" y="23" width="50" height="12" rx="2.4" fill="currentColor" />
    <rect x="11" y="36.5" width="42" height="21.5" rx="2.4" fill="currentColor" />
    <path d="M28 23v35M36 23v35" strokeWidth="1.6" {...cut} />
    <path d="M7 36h50" strokeWidth="1.4" {...cut} />
    <path d="M32 22c-3-10-15-11-14-4s9 6 14 4Zm0 0c3-10 15-11 14-4s-9 6-14 4Z" fill="currentColor" stroke={CUT} strokeWidth="1.2" strokeLinejoin="round" />
    <circle cx="32" cy="22" r="3.4" fill="currentColor" stroke={CUT} strokeWidth="1.2" />
  </g>,
  salju: <g stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" fill="none">
    <path d="M32 6v52M9.5 19l45 26M9.5 45l45-26" strokeWidth="3.6" />
    <path d="m25 11 7 6 7-6M25 53l7-6 7 6M9 28l9 2-3 8M55 28l-9 2 3 8M9 36l9-2-3-8M55 36l-9-2 3-8" strokeWidth="2.8" />
    <circle cx="32" cy="32" r="4" fill="currentColor" />
  </g>,
  tongkat: <g fill="none" strokeLinecap="round">
    <path d="M38 56V22a8 8 0 0 0-16 0v2" stroke="currentColor" strokeWidth="9" />
    <path d="M38 56V22a8 8 0 0 0-16 0v2" stroke={CUT} strokeWidth="2.2" strokeDasharray="1 6" strokeLinecap="butt" />
  </g>,
  lonceng: <g>
    <path d="M32 12c-9.4 0-15 7.4-15 17v8.4L12 45h40l-5-7.6V29c0-9.6-5.6-17-15-17Z" fill="currentColor" />
    <circle cx="32" cy="50" r="4.5" fill="currentColor" />
    <path d="M32 11c-4-5-11-5-11 0s7 4 11 0Zm0 0c4-5 11-5 11 0s-7 4-11 0Z" fill="currentColor" />
    <path d="M15.5 40.5h33M24 25q8-5 16 0" strokeWidth="1.5" {...cut} />
  </g>,
  kaus: <g>
    <path d="M22 18h20v18c0 3 1 4 3 6l5.5 5.2c3.5 3.4 1 9.8-4.2 8.8L28 52c-6-1.2-9.4-6-8.6-11.8L22 30Z" fill="currentColor" />
    <rect x="18.5" y="7" width="27" height="10" rx="5" fill="currentColor" />
    <path d="M20 18.6h24M24 27h16M23.4 34h16" strokeWidth="1.4" strokeDasharray="2 3" {...cut} />
  </g>,
  boneka: <g>
    <circle cx="32" cy="45" r="14.5" fill="currentColor" />
    <circle cx="32" cy="24" r="10.5" fill="currentColor" />
    <rect x="23" y="11.5" width="18" height="3.2" rx="1.6" fill="currentColor" />
    <rect x="26" y="2.5" width="12" height="10" rx="1.5" fill="currentColor" />
    <path d="M26 9.8h12M23 32.6q9 4 18 0" strokeWidth="1.6" {...cut} />
    <circle cx="28.4" cy="22" r="1.5" fill={CUT} /><circle cx="35.6" cy="22" r="1.5" fill={CUT} />
    <circle cx="32" cy="41" r="1.6" fill={CUT} /><circle cx="32" cy="47" r="1.6" fill={CUT} /><circle cx="32" cy="53" r="1.6" fill={CUT} />
    <path d="M17.5 40l-8-5m2.6 1.6-3-.2m3 .2-1 2.8M46.5 40l8-5m-2.6 1.6 3-.2m-3 .2 1 2.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" fill="none" />
  </g>,
  bunga: <g>
    {[0, 60, 120, 180, 240, 300].map(turn => <g key={turn} transform={`rotate(${turn} 32 32)`}>
      <ellipse cx="32" cy="16.5" rx="8.6" ry="12" fill="currentColor" />
      <path d="M32 9v11" strokeWidth="1.3" {...cut} />
    </g>)}
    <circle cx="32" cy="32" r="8.6" fill={CUT} />
    <circle cx="32" cy="32" r="5.6" fill="currentColor" />
  </g>,
};
