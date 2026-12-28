import { cx } from "@/components/main-wam/ui";
import { DOSE, type Dose } from "@/lib/main-wam/dose";
import css from "./dose.module.css";

/** The feeling a mission or a ride stands for, by name. */
export function DoseTag({ dose, className }: { dose: Dose; className?: string }) {
  return <span className={cx(css.tag, css[dose.key], className)}>{dose.name}</span>;
}

/** What the four names mean, once per screen. */
export function DoseLegend() {
  return (
    <ul className={css.legend} aria-label="Arti DOSE">
      {DOSE.map(dose => <li key={dose.key}><DoseTag dose={dose} /><span>{dose.feel}</span></li>)}
    </ul>
  );
}
