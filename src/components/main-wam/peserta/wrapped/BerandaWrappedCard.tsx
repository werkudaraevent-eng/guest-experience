import Link from "next/link";
import { mainWamPath } from "@/lib/routes";
import css from "./wrapped.module.css";

export const WRAPPED_WORDMARK = "/wam/kv/wordmark-shaping-tomorrow.webp";
export const WRAPPED_DOOR = "/wam/kv/pintu-runway.webp";

/** Beranda's special card for WAM 2026 Wrapped (prototype part 1): the KV's dark card, the wordmark, the door and the parang band. */
export function BerandaWrappedCard({ href = mainWamPath.wrapped }: { href?: string }) {
  return (
    <section className={css.card} aria-labelledby="mw-wrapped-card-title">
      {/* eslint-disable-next-line @next/next/no-img-element -- a fixed KV picture from public/, drawn as is */}
      <img className={css.cardDoor} src={WRAPPED_DOOR} alt="" width={1014} height={716} decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element -- a fixed KV picture from public/, drawn as is */}
      <img className={css.cardMark} src={WRAPPED_WORDMARK} alt="Shaping Tomorrow" width={1200} height={373} decoding="async" />
      <h2 id="mw-wrapped-card-title" className={css.cardTitle}>Wrapped</h2>
      <p className={css.cardText}>Empat hari di Kota Batu, terangkum khusus untukmu.</p>
      <Link className={css.cta} href={href}>Putar Wrapped</Link>
      <div className={css.band} aria-hidden />
    </section>
  );
}
