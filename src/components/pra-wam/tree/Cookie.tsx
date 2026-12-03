import type { CookieKind } from "@/lib/pra-wam/tree-lighting";

const ICING = "#fffaf2";

/** Christmas symbols (3 Des 2026, Christmas Tree Lighting): flat shapes drawn here; decoration, named in text beside them. */
export function Cookie({ kind, size = 56 }: { kind: CookieKind; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden focusable="false">{SHAPES[kind]}</svg>;
}

const SHAPES: Record<CookieKind, React.ReactNode> = {
  jahe: <g>
    <path d="M32 6a9 9 0 0 1 6.2 15.5c4.6 1.1 8.4 2.8 12 3.6 3.6.9 4 6.4.2 7.2-3 .6-6.2-.3-8.4-.4l.9 7.2 7.6 12.6c2 3.4-2.2 6.8-5 4l-8.6-9.6c-1.6-1.6-3.2-1.6-4.8 0l-8.6 9.6c-2.8 2.8-7-.6-5-4l7.6-12.6.9-7.2c-2.2.1-5.4 1-8.4.4-3.8-.8-3.4-6.3.2-7.2 3.6-.8 7.4-2.5 12-3.6A9 9 0 0 1 32 6Z" fill="#b8693a" />
    <circle cx="28.6" cy="13.6" r="1.4" fill={ICING} /><circle cx="35.4" cy="13.6" r="1.4" fill={ICING} />
    <path d="M28.5 18q3.5 2.4 7 0" stroke={ICING} strokeWidth="1.4" strokeLinecap="round" fill="none" />
    <circle cx="32" cy="28" r="1.6" fill="#d7263d" /><circle cx="32" cy="34" r="1.6" fill="#1f8a5a" />
    <path d="M16 27.5l2-1.6 2 1.6 2-1.6M42 27.5l2-1.6 2 1.6 2-1.6M21 50l2-1.4 2 1.4M39 50l2-1.4 2 1.4" stroke={ICING} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </g>,
  pohon: <g>
    <path d="M32 6 16 30h7L13 46h15v8h8v-8h15L41 30h7Z" fill="#2f8f57" />
    <path d="M32 6 16 30h7L13 46h15v8h8v-8h15L41 30h7Z" fill="none" stroke={ICING} strokeWidth="1.6" strokeLinejoin="round" />
    <path d="m32 2 1.6 3.4 3.6.4-2.7 2.5.7 3.6-3.2-1.8-3.2 1.8.7-3.6-2.7-2.5 3.6-.4Z" fill="#f2c94c" />
    <circle cx="27" cy="26" r="1.8" fill="#d7263d" /><circle cx="37" cy="33" r="1.8" fill="#f2c94c" /><circle cx="24" cy="40" r="1.8" fill="#f2c94c" /><circle cx="40" cy="42" r="1.8" fill="#d7263d" /><circle cx="33" cy="19" r="1.6" fill={ICING} />
  </g>,
  bintang: <g>
    <path d="m32 4 8 16.4 18 2.6-13 12.7 3 17.9L32 45.2 16 53.6l3-17.9L6 23l18-2.6Z" fill="#e0ad55" />
    <path d="m32 12 5.4 11 12.1 1.8-8.8 8.5 2.1 12-10.8-5.7-10.8 5.7 2.1-12-8.8-8.5 12.1-1.8Z" fill="none" stroke={ICING} strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="32" cy="31" r="2.2" fill="#d7263d" />
  </g>,
  salju: <g>
    <path d="M32 6v52M9.5 19l45 26M9.5 45l45-26" stroke="#e8f6ff" strokeWidth="5" strokeLinecap="round" />
    <path d="M32 6v52M9.5 19l45 26M9.5 45l45-26" stroke="#7cc4ea" strokeWidth="2" strokeLinecap="round" />
    <path d="m25 10 7 6 7-6M25 54l7-6 7 6M8 28l9 2-3 8M56 28l-9 2 3 8M8 36l9-2-3-8M56 36l-9-2 3-8" stroke="#e8f6ff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <circle cx="32" cy="32" r="5" fill="#e8f6ff" stroke="#7cc4ea" strokeWidth="1.6" />
  </g>,
  tongkat: <g>
    <path d="M38 56V22a8 8 0 0 0-16 0v2" stroke="#fff" strokeWidth="9" strokeLinecap="round" fill="none" />
    <path d="M38 56V22a8 8 0 0 0-16 0v2" stroke="#d7263d" strokeWidth="9" strokeLinecap="round" strokeDasharray="5 5" fill="none" />
    <path d="M38 56V22a8 8 0 0 0-16 0v2" stroke="rgba(0,0,0,.12)" strokeWidth="9" strokeLinecap="round" fill="none" transform="translate(1 1)" opacity=".3" />
  </g>,
  lonceng: <g>
    <path d="M32 10c-9.4 0-15 7.4-15 17v9.4L12 44h40l-5-7.6V27c0-9.6-5.6-17-15-17Z" fill="#e6a943" />
    <path d="M14.6 40h34.8" stroke={ICING} strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="32" cy="48.5" r="4.5" fill="#b8693a" />
    <path d="M32 10c-4-5-11-5-11 0s7 4 11 0Zm0 0c4-5 11-5 11 0s-7 4-11 0Z" fill="#d7263d" />
    <path d="M24 24q8-5 16 0" stroke={ICING} strokeWidth="1.6" strokeLinecap="round" fill="none" />
  </g>,
  kaus: <g>
    <path d="M22 14h20v22c0 3 1 4 3 6l5.5 5.2c3.5 3.4 1 9.8-4.2 8.8L28 52c-6-1.2-9.4-6-8.6-11.8L22 30Z" fill="#d7263d" />
    <rect x="18.5" y="7" width="27" height="10" rx="5" fill={ICING} />
    <path d="M24 26h16M23.4 33h16" stroke={ICING} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 3" />
    <path d="M45 46.5c3 0 5.5 2.6 4.3 5.6" stroke={ICING} strokeWidth="1.8" strokeLinecap="round" fill="none" />
  </g>,
  boneka: <g>
    <circle cx="32" cy="45" r="14.5" fill="#fff" stroke="#9db6cc" strokeWidth="1.6" />
    <circle cx="32" cy="24" r="10.5" fill="#fff" stroke="#9db6cc" strokeWidth="1.6" />
    <path d="M22.5 31.5c6 3 13 3 19 0l1.5 3.2c-7 3.4-15 3.4-22 0Z" fill="#d7263d" />
    <path d="M40 33.5l4 9-4.6 1-2.4-8.4Z" fill="#b81d31" />
    <rect x="23" y="11.5" width="18" height="3.2" rx="1.6" fill="#22304a" />
    <rect x="26" y="2.5" width="12" height="10" rx="1.5" fill="#22304a" />
    <rect x="26" y="9" width="12" height="2.2" fill="#d7263d" />
    <circle cx="28.4" cy="22" r="1.5" fill="#22304a" /><circle cx="35.6" cy="22" r="1.5" fill="#22304a" />
    <path d="M32 24.6l7.5 2-7.5 1.6Z" fill="#f08a24" />
    <circle cx="32" cy="41" r="1.6" fill="#22304a" /><circle cx="32" cy="47" r="1.6" fill="#22304a" /><circle cx="32" cy="53" r="1.6" fill="#22304a" />
    <path d="M18 40l-8-5m2.6 1.6-3-.2m3 .2-1 2.8M46 40l8-5m-2.6 1.6 3-.2m-3 .2 1 2.8" stroke="#6b4226" strokeWidth="1.8" strokeLinecap="round" fill="none" />
  </g>,
  karangan: <g>
    <circle cx="32" cy="34" r="18" stroke="#2f8f57" strokeWidth="11" fill="none" />
    <circle cx="32" cy="34" r="18" stroke={ICING} strokeWidth="1.4" strokeDasharray="3 5" fill="none" />
    <circle cx="20" cy="26" r="2.4" fill="#d7263d" /><circle cx="45" cy="30" r="2.4" fill="#d7263d" /><circle cx="40" cy="48" r="2.4" fill="#d7263d" /><circle cx="22" cy="44" r="2.4" fill="#d7263d" />
    <path d="M32 18c-4-5-11-4.6-10 .4s7.4 3 10-.4Zm0 0c4-5 11-4.6 10 .4s-7.4 3-10-.4Z" fill="#d7263d" /><path d="m30 19-3 9m5-9 3 9" stroke="#d7263d" strokeWidth="2.4" strokeLinecap="round" />
  </g>,
};
