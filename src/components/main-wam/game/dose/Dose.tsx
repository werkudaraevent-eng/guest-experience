import { cx } from "@/components/main-wam/ui";
import type { Dose } from "@/lib/main-wam/dose";
import css from "./dose.module.css";

/** The feeling a mission or a ride stands for, by name. */
export function DoseTag({ dose, className }: { dose: Dose; className?: string }) {
  return <span className={cx(css.tag, css[dose.key], className)}>{dose.name}</span>;
}

/** What the names on this screen mean, once. */
export function DoseLegend({ doses }: { doses: readonly Dose[] }) {
  return (
    <ul className={css.legend} aria-label="Arti DOSE">
      {doses.map(dose => <li key={dose.key}><DoseTag dose={dose} /><span>{dose.feel}</span></li>)}
    </ul>
  );
}
