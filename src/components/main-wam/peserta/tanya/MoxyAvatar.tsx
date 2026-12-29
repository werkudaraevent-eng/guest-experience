import { cx } from "@/components/main-wam/ui";
import css from "./moxy.module.css";

/**
 * Moxy's avatar (owner, 24 Dec 2026: "simple dan ai banget"): a round brand badge with a four-point spark and a small
 * one beside it, drawn in --mw-on-primary. At rest the small spark twinkles and a soft ring pulses every few seconds;
 * while an answer loads the ring turns and the big spark turns with it. Under prefers-reduced-motion it rests.
 * Decorative: the name is said by the control or the text beside it.
 */
export function MoxyAvatar({ size = 32, typing = false, className }: { size?: 24 | 32 | 36; typing?: boolean; className?: string }) {
  return <span className={cx(css.avatar, size === 24 && css.s24, size === 36 && css.s36, typing && css.typing, className)} aria-hidden data-typing={typing || undefined}>
    <span className={css.ring} />
    <svg className={css.mark} viewBox="0 0 24 24" focusable="false">
      <path className={css.big} d="M10 3.5c.5 3.6 2.4 5.5 6 6-3.6.5-5.5 2.4-6 6-.5-3.6-2.4-5.5-6-6 3.6-.5 5.5-2.4 6-6Z" />
      <path className={css.small} d="M17.5 13.5c.25 1.8 1.2 2.75 3 3-1.8.25-2.75 1.2-3 3-.25-1.8-1.2-2.75-3-3 1.8-.25 2.75-1.2 3-3Z" />
    </svg>
  </span>;
}
