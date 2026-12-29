import Link, { useLinkStatus } from "next/link";
import type { AgendaDayTab } from "@/lib/main-wam/peserta/agenda";
import { Words } from "@/components/main-wam/i18n";
import { SrOnly, cx } from "@/components/main-wam/ui";
import css from "./agenda.module.css";

/**
 * What a tab says (prototipe .dtab): a big date ("5") over a small line ("Sel Jan"), a Persiapan day too
 * ("28" over "Sen Des"). The date line comes as "Sel, 5 Jan"; anything that does not read that way
 * falls back to the whole text.
 */
export function tabParts(item: Pick<AgendaDayTab, "day" | "date">): { big: string; small: string } {
  const match = /^(\S+?),?\s+(\d{1,2})\s+(\S+)$/.exec(item.date.trim());
  if (!match) return { big: item.day, small: item.date };
  const [, weekday, date, month] = match;
  return { big: date, small: `${weekday} ${month}` };
}

/** The tapped day looks pressed until it answers. */
function TabWait() {
  return useLinkStatus().pending ? <span hidden data-wait /> : null;
}

/**
 * The day tabs of Agenda (prototipe .dtabs): links, the chosen day in the address (aria-current), each
 * one a big number over the weekday and month. Today has a gold dot and is said ("hari ini"). Under
 * 300 px they wrap to two rows (the page's `dayTabs` class). Not prefetched (29 Des 2026): every tab asked the
 * server on each visit and after every change of the schedule, on every open phone.
 */
export function AgendaDayTabs({ days, current, hrefOf, label, className }: {
  days: readonly AgendaDayTab[];
  current: string;
  hrefOf: (item: AgendaDayTab) => string;
  label: string;
  className?: string;
}) {
  return <nav aria-label={label} className={cx(css.dtabs, className)}>
    {days.map(item => {
      const { big, small } = tabParts(item);
      const chosen = item.key === current;
      // "Hari 2, Sel, 5 Jan": the spoken name keeps the day and the date whole.
      return <Link key={item.key} href={hrefOf(item)} prefetch={false} className={cx(css.dtab, item.today && css.dtabToday)} aria-current={chosen ? "page" : undefined}>
        <span className={css.dtabBig} aria-hidden>{big}</span>
        <span className={css.dtabSmall} aria-hidden>{small}</span>
        <SrOnly>{item.day}, {item.date}{item.today && <Words k="ui.todaySr" />}</SrOnly>
        <TabWait />
      </Link>;
    })}
  </nav>;
}
