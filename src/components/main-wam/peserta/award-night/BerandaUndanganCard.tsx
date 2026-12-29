import Link from "next/link";
import css from "./beranda-undangan.module.css";

/**
 * Beranda's special card for the Undangan Award Night (locked design, FigCraft 24 Award Night U01): shown from
 * the moment the invitation reached this person until they open it (or the admin's end time).
 */
export function BerandaUndanganCard({ href }: { href: string }) {
  return <article className={css.card} aria-labelledby="undangan-award-night">
    <img className={css.door} src="/wam/kv/pintu-runway.webp" width={1014} height={716} alt="" aria-hidden />
    <span className={css.kick}>KHUSUS UNTUKMU</span>
    <h2 id="undangan-award-night" className={css.title}>Undangan Awarding Night</h2>
    <p className={css.body}>Setelah kerja kerasmu sepanjang tahun, malam ini giliranmu dirayakan.</p>
    <Link className={css.cta} href={href}>Buka undangan</Link>
    <div className={css.band} aria-hidden />
  </article>;
}
