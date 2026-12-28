import Link from "next/link";
import { tulisan } from "./font";
import css from "./selamat-datang.module.css";

/** Beranda's first card until the welcome card is opened, for whoever missed its notification: the same card, still folded. */
export function BerandaWelcomeCard({ name, href }: { name: string; href: string }) {
  return <article className={`${tulisan.variable} ${css.home}`} aria-labelledby="kartu-selamat-datang">
    <div className={css.homeArt}><img src="/wam/selamat-datang/kota-batu.webp" width={992} height={730} alt="" /></div>
    <div className={css.homeText}>
      <h2 id="kartu-selamat-datang" className={css.homeTitle}><span className={css.homeName}>{name},</span> ada kartu kecil untukmu.</h2>
      <Link className={css.open} href={href}>Buka kartu</Link>
    </div>
  </article>;
}
