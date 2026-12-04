import css from "./tree.module.css";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join("").toUpperCase();

/**
 * One person as a list tile (4 Des 2026, Christmas Tree Lighting): a small round avatar (photo, else
 * kartu tokoh figure, else initials) with a fine gold ring and the name beside it, in full. The
 * figures are not known to everyone, so the name does the work; the same tile is on the TV and on the phone.
 */
export function XmasTile({ name, image, style }: { name: string; image: string | null; style?: React.CSSProperties }) {
  return <li className={css.tile} style={{ ["--len" as string]: name.length, ...style }}>
    <span className={css.tileAv}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a profile photo or a figure, already small */}
      {image ? <img src={image} alt="" decoding="async" /> : <span className={css.tileInitials}>{initials(name)}</span>}
    </span>
    <span className={css.tileName}>{name}</span>
  </li>;
}
