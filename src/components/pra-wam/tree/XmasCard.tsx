import css from "./tree.module.css";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join("").toUpperCase();

/**
 * One person on the TV (3 Des 2026, Christmas Tree Lighting): the round avatar as in the app, their
 * photo or else their kartu tokoh figure, with a fine gold ring and a Santa hat in deep red,
 * with their name under it.
 */
export function XmasAvatar({ name, image }: { name: string; image: string | null }) {
  return <figure className={css.xav} style={{ ["--len" as string]: name.length }}>
    <span className={css.xavRing}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a profile photo or a figure, already small */}
      {image ? <img src={image} alt="" decoding="async" /> : <span className={css.xavInitials}>{initials(name)}</span>}
      <svg className={css.xavHat} viewBox="0 0 64 64" aria-hidden>
        <path d="M9 44C11 26 24 12 41 11c8-.5 14 4 15 11 .6 4-1 7-3 9-2-4-6-6-10-4-4 2-5 8-2 13 1 2 3 3 5 4Z" fill="#9e1f2e" />
        <rect x="4" y="40" width="50" height="13" rx="6.5" fill="#f4ead6" stroke="#d8cbb0" strokeWidth="1.2" />
        <circle cx="55" cy="32" r="6.5" fill="#f4ead6" stroke="#d8cbb0" strokeWidth="1.2" />
      </svg>
    </span>
    <figcaption>{name}</figcaption>
  </figure>;
}
