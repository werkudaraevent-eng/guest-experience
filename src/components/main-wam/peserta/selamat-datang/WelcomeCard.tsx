import type { WelcomeText } from "@/lib/main-wam/kiriman";
import { tulisan } from "./font";
import css from "./selamat-datang.module.css";

/**
 * Kartu selamat datang di kamar (owner, 28 Dec 2026): one folded paper card, after the cards the team puts in guests'
 * hotel rooms. The painting of Kota Batu is its front; the letter folds down from it once, the first time it opens (not
 * under reduced motion). In the owner's order: the name, the snacks, the closing wish. Its text is Admin WAM 2026's.
 */
export function WelcomeCard({ name, text, unfold = false, heading: Heading = "h1" }: {
  /** Nama panggilan, without Pak/Bu (docs/aturan-wam.md §4: how the app speaks to the person themself). */
  name: string;
  text: WelcomeText;
  unfold?: boolean;
  /** "p" where the card is shown inside another page (Admin's preview). */
  heading?: "h1" | "p";
}) {
  return <article className={`${tulisan.variable} ${css.card} ${unfold ? css.unfold : ""}`}>
    <div className={css.front}>
      <img src="/wam/selamat-datang/kota-batu.webp" width={992} height={730} fetchPriority="high" alt="Lukisan cat air Kota Batu saat senja: gunung, bianglala alun-alun, dan dahan apel" />
    </div>
    <div className={css.letter}>
      <Heading className={css.hello}><span className={css.name}>{name},</span> {text.hello}</Heading>
      <div className={css.snack}>
        <p>{text.snack}</p>
        <img src="/wam/selamat-datang/keranjang.webp" width={432} height={441} alt="" />
      </div>
      <p className={css.wish}>{text.wish}</p>
      <span className={css.stamp} aria-hidden><img src="/tv/kartu/pegasus-putih.svg" width={96} height={113} alt="" /></span>
    </div>
  </article>;
}
