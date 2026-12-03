import { wibDate } from "@/lib/pra-wam/appraisal";
import { seasonGreeting } from "@/lib/pra-wam/season";
import { Santa } from "./Santa";
import css from "./season.module.css";

/**
 * Theme Natal (3 Des 2026): Santa with a short greeting at the top of Beranda and Ringkasan BoD,
 * its words following the date (seasonGreeting). Shown only while the theme is "Natal & Tahun Baru".
 */
export function SeasonGreeting({ now = new Date() }: { now?: Date }) {
  const words = seasonGreeting(wibDate(now.toISOString()));
  return <section className={css.greeting} aria-label={words.title}>
    <Santa size={64} className={css.santa} />
    <span className={css.greetingText}>
      <strong>{words.title}</strong>
      <span>{words.text}</span>
    </span>
  </section>;
}
