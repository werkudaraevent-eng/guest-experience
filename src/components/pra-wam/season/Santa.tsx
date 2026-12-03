/** A friendly Santa face (3 Des 2026, theme Natal): flat shapes, drawn here, decoration only. */
export function Santa({ size = 72, className }: { size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 120 120" aria-hidden focusable="false">
    <circle cx="60" cy="64" r="50" fill="#eaf3fb" />
    {/* beard */}
    <path d="M30 66c0 28 14 46 30 46s30-18 30-46c-6 10-18 15-30 15S36 76 30 66Z" fill="#fff" stroke="#d9e1ea" strokeWidth="1.5" />
    {/* face */}
    <circle cx="60" cy="64" r="21" fill="#f6c9a8" />
    <circle cx="47" cy="70" r="5" fill="#f29a92" opacity=".7" />
    <circle cx="73" cy="70" r="5" fill="#f29a92" opacity=".7" />
    <circle cx="52" cy="61" r="2.6" fill="#22304a" />
    <circle cx="68" cy="61" r="2.6" fill="#22304a" />
    <path d="M47 55q5-4 10 0M63 55q5-4 10 0" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" />
    {/* mustache and nose */}
    <path d="M60 74c-5-6-14-5-17 1 6 3 12 3 17-1Zm0 0c5-6 14-5 17 1-6 3-12 3-17-1Z" fill="#fff" stroke="#d9e1ea" strokeWidth="1.2" />
    <circle cx="60" cy="70" r="4" fill="#e88f74" />
    {/* hat */}
    <path d="M34 48c3-22 20-36 40-36 12 0 20 7 21 17 .5 5-2 9-5 12-2-6-8-9-13-7-6 2-7 9-4 15Z" fill="#d7263d" />
    <path d="M74 12c12 0 20 7 21 17 .5 5-2 9-5 12-1-8-8-13-16-14-12-1-27 5-36 17 4-19 19-32 36-32Z" fill="#ef4256" opacity=".55" />
    <rect x="28" y="42" width="66" height="15" rx="7.5" fill="#fff" stroke="#d9e1ea" strokeWidth="1.5" />
    <circle cx="93" cy="42" r="8" fill="#fff" stroke="#d9e1ea" strokeWidth="1.5" />
  </svg>;
}
