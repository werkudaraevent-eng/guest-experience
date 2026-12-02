"use client";

import { useMemo, useState } from "react";
import { BellOff, Check, Search, X } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { Person } from "@/components/main-wam/momen/EditorTagSheet";
import { Button, Sheet } from "@/components/main-wam/ui";
import { departmentIds, departmentList, searchPeople, type Recipient } from "@/lib/main-wam/panitia/recipients";
import css from "./announce.module.css";

/** The avatar of the photo editor's tag list wants a TagCandidate; a recipient is one with no seat or room. */
export const asCandidate = (person: Recipient) => ({ id: person.id, name: person.name, department: person.department, bod: person.bod, seatmate: false, roommate: false, photo: person.photo });

/**
 * "Pilih orang" (KONTRAK §9 #45): the people Main WAM is on for, searchable by name or department, as
 * the photo editor's tag list is built (avatar, name, department, a BOD chip, a check), with the chosen
 * ones as removable chips above the list, "N dipilih", and quick actions: everyone of a department,
 * everyone shown, clear. No upper limit. A person with no phone on says "Hanya lonceng" (the bell is
 * all they get). Chosen ids keep the order they were chosen in; nothing is sent from here.
 */
export function RecipientPicker({ open, onClose, people, chosen, onChange, initialQuery = "" }: {
  open: boolean;
  onClose: () => void;
  people: readonly Recipient[];
  chosen: readonly string[];
  onChange: (next: string[]) => void;
  initialQuery?: string;
}) {
  const t = useT();
  const [query, setQuery] = useState(initialQuery);
  const byId = useMemo(() => new Map(people.map(person => [person.id, person])), [people]);
  const list = useMemo(() => searchPeople(people, query), [people, query]);
  const departments = useMemo(() => departmentList(people), [people]);
  const picked = useMemo(() => new Set(chosen), [chosen]);
  const known = chosen.filter(id => byId.has(id));
  const shownLeft = list.filter(person => !picked.has(person.id));

  const toggle = (id: string) => onChange(picked.has(id) ? chosen.filter(other => other !== id) : [...chosen, id]);
  const add = (ids: string[]) => onChange([...chosen, ...ids.filter(id => !picked.has(id))]);

  return <Sheet open={open} onClose={onClose} title={t("announce.pick.title")} subtitle={t("announce.pick.sub")} className={css.sheet}
    footer={<Button block onClick={onClose}>{t("announce.pick.done", { n: known.length })}</Button>}>
    <div className={css.body}>
      <div className={css.sticky}>
        <label className={css.search}>
          <Search aria-hidden />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={t("announce.pick.search")} aria-label={t("announce.pick.searchLabel")} enterKeyHint="search" autoComplete="off" />
        </label>
        <div className={css.tools}>
          <span className={css.count} aria-live="polite">{t("announce.pick.count", { n: known.length })}</span>
          <select className={css.select} value="" aria-label={t("announce.pick.byDeptLabel")} onChange={event => { if (event.target.value) add(departmentIds(people, event.target.value)); }}>
            <option value="">{t("announce.pick.byDept")}</option>
            {departments.map(item => <option key={item.name} value={item.name}>{`${item.name} (${item.count})`}</option>)}
          </select>
          <button type="button" className={css.tool} disabled={!shownLeft.length} onClick={() => add(shownLeft.map(person => person.id))}>{t("announce.pick.shown", { n: list.length })}</button>
          <button type="button" className={css.tool} disabled={!known.length} onClick={() => onChange([])}>{t("announce.pick.clear")}</button>
        </div>
        {known.length > 0 && <ul className={css.chosen} aria-label={t("announce.pick.chosen")}>
          {known.map(id => { const person = byId.get(id)!; return <li key={id}>
            <button type="button" className={css.chip} aria-label={t("announce.pick.remove", { name: person.name })} onClick={() => toggle(id)}>
              <Person person={asCandidate(person)} size={22} /><span>{person.name}</span><X aria-hidden />
            </button>
          </li>; })}
        </ul>}
      </div>
      {list.length > 0
        ? <ul className={css.people} aria-label={t("announce.pick.list")}>
          {list.map(person => { const on = picked.has(person.id); return <li key={person.id}>
            <button type="button" role="checkbox" aria-checked={on} className={css.person} onClick={() => toggle(person.id)}>
              <Person person={asCandidate(person)} size={40} />
              <span className={css.personText}>
                <b>{person.name}</b>
                <small>{person.department || "–"}</small>
                {!person.phone && <small className={css.bell}><BellOff aria-hidden />{t("announce.pick.bellOnly")}</small>}
              </span>
              {person.bod && <span className={css.bod}>{t("announce.pick.bod")}</span>}
              <span className={css.mark} aria-hidden>{on ? <Check /> : null}</span>
            </button>
          </li>; })}
        </ul>
        : <p className={css.none} role="status">{t("announce.pick.none")}</p>}
    </div>
  </Sheet>;
}
