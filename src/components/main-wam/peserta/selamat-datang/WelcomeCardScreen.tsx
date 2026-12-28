import Link from "next/link";
import { ScreenContent } from "@/components/main-wam/shell";
import { tulisan } from "./font";
import css from "./selamat-datang.module.css";

/**
 * Kartu selamat datang di kamar (contoh untuk pemilik, 28 Des 2026): one folded paper card, after the cards the team
 * puts in guests' hotel rooms. The painting of Kota Batu is its front; the letter folds down from it once, the first
 * time it opens (not under reduced motion). In the owner's order: the name, the snacks, the closing wish.
 */
export function WelcomeCardScreen({ name, homeHref, opened = false }: {
  /** Nama panggilan, without Pak/Bu (docs/aturan-wam.md §4: how the app speaks to the person themself). */
  name: string;
  homeHref: string;
  /** Opened before: the card lies open at once. */
  opened?: boolean;
}) {
  return <ScreenContent>
    <article className={`${tulisan.variable} ${css.card} ${opened ? "" : css.unfold}`}>
      <div className={css.front}>
        <img src="/wam/selamat-datang/kota-batu.webp" width={992} height={730} fetchPriority="high" alt="Lukisan cat air Kota Batu saat senja: gunung, bianglala alun-alun, dan dahan apel" />
      </div>
      <div className={css.letter}>
        <h1 className={css.hello}><span className={css.name}>{name},</span> selamat datang di kamarmu.</h1>
        <div className={css.snack}>
          <p>Ada cemilan yang sudah kami siapkan untukmu. Semoga kamu suka.</p>
          <img src="/wam/selamat-datang/keranjang.webp" width={432} height={441} alt="" />
        </div>
        <p className={css.wish}>Selamat menikmati hari-hari di Batu. Semoga kamu senang selama di sini.</p>
        <div className={css.sign}>
          <p>Panitia WAM 2026</p>
          <span className={css.stamp} aria-hidden><img src="/tv/kartu/pegasus-putih.svg" width={96} height={113} alt="" /></span>
        </div>
      </div>
    </article>
    <Link className={css.close} href={homeHref}>Tutup kartu</Link>
  </ScreenContent>;
}
