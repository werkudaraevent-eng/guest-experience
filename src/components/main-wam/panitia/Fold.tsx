import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import css from "./review.module.css";

/** What a control rarely needs, closed until it is asked for. */
export const Fold = ({ title, children }: { title: string; children: ReactNode }) =>
  <details className={css.fold}><summary><span>{title}</span><ChevronDown aria-hidden /></summary><div className={css.foldBody}>{children}</div></details>;

/** Name and value, one line each. */
export const Pairs = ({ rows }: { rows: readonly { key: string; name: string; value: string }[] }) =>
  <dl className={css.pairs}>{rows.map(row => <div key={row.key}><dt>{row.name}</dt><dd>{row.value}</dd></div>)}</dl>;
