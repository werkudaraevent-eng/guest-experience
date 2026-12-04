/**
 * A prize wheel with its pointer, drawn like the lucide icons around it (24 grid, 2px line,
 * currentColor), for "Putar roda" (Christmas Tree Lighting, 3 Des 2026).
 */
export function WheelIcon({ size = 24, className }: { size?: number; className?: string }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
    <circle cx="12" cy="13" r="9" />
    <path d="M3 13h18M7.5 5.2l9 15.6M16.5 5.2l-9 15.6" strokeWidth="1.5" />
    <circle cx="12" cy="13" r="1.8" fill="currentColor" />
    <path d="M10 1.5h4L12 5Z" fill="currentColor" strokeWidth="1.2" />
  </svg>;
}
