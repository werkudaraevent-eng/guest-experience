"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { Check, Info, Leaf, Search, UserSearch, Users } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { failText, MwRequestError, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent, ScreenSection } from "@/components/main-wam/shell";
import { Avatar, Banner, Button, Card, CardHead, EmptyState, EyebrowLabel, List, ListRow, ProgressBar, Sheet, SrOnly, TextField, useToast } from "@/components/main-wam/ui";
import { number } from "@/lib/main-wam/i18n";
import {
  answerFromDraft, draftComplete, EMPTY_NAVIGATOR_DRAFT, NAVIGATOR_BOTTLES, NAVIGATOR_CHARGES, NAVIGATOR_DISTANCE, NAVIGATOR_TRAVEL, needsDistance,
  type NavigatorCarbonDraft, type NavigatorCarbonList, type NavigatorCarbonPerson,
} from "@/lib/main-wam/navigator-karbon";
import { mainWamApi } from "@/lib/routes";
import karbon from "@/components/main-wam/peserta/karbon/karbon.module.css";
import css from "./navigator-karbon.module.css";

/**
 * Navigator WAM → Jejak karbon peserta (owner, 23 Dec 2026; prototype screens 3 and 4): how many participants still
 * have no Jejak karbon ("9 peserta belum mengisi", "48 dari 57 sudah terisi"), a search by name, and ONLY those
 * without an entry, each with "Bantu isi". That opens a sheet of four tap questions (the calculator's own choices)
 * and "Simpan untuk <nama>"; once saved the person leaves the list. Someone who filled it meanwhile (409) leaves the
 * list too, with their answer untouched. Built from the kit and the calculator's own chips (karbon.module.css).
 */
export function NavigatorCarbonScreen({ initial, top }: { initial: NavigatorCarbonList | null; /** Kelola: what stands above the list (the panitia's Tambahan acara). */ top?: ReactNode }) {
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const [people, setPeople] = useState<NavigatorCarbonPerson[]>(initial?.people ?? []);
  const [filled, setFilled] = useState(initial?.filled ?? 0);
  const [query, setQuery] = useState("");
  const [target, setTarget] = useState<NavigatorCarbonPerson | null>(null);
  const [draft, setDraft] = useState<NavigatorCarbonDraft>(EMPTY_NAVIGATOR_DRAFT);
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const shown = useMemo(() => {
    const words = query.trim().toLocaleLowerCase("id");
    if (!words) return people;
    return people.filter(person => `${person.name} ${person.department}`.toLocaleLowerCase("id").includes(words));
  }, [people, query]);

  if (!initial) return <ScreenContent>{top}<Banner tone="error">{t("navigator.karbon.loadError")}</Banner></ScreenContent>;

  const total = initial.total;
  const left = people.length;
  const canFill = initial.open && initial.storage === "ok";

  const openFor = (person: NavigatorCarbonPerson) => { setTarget(person); setDraft(EMPTY_NAVIGATOR_DRAFT); setTried(false); setError(""); };
  const leaveList = (person: NavigatorCarbonPerson) => {
    setPeople(list => list.filter(item => item.id !== person.id));
    setFilled(count => count + 1);
    setTarget(null);
  };

  async function save() {
    if (!target || saving) return;
    const answer = answerFromDraft(draft, t("navigator.karbon.from"));
    if (!answer) { setTried(true); return; }
    setSaving(true);
    setError("");
    try {
      await mwRequest(mainWamApi.navigatorCarbon, { method: "POST", json: { employeeId: target.id, answer } });
      toast.show({ text: t("navigator.karbon.saved", { name: target.name }), tone: "success" });
      leaveList(target);
    } catch (problem) {
      if (problem instanceof MwRequestError && problem.status === 409 && problem.message === t("navigator.karbon.srv.filled")) {
        toast.show({ text: t("navigator.karbon.already", { name: target.name }), tone: "info" });
        leaveList(target);
      } else setError(failText(problem));
    } finally { setSaving(false); }
  }

  return <ScreenContent>
    {top}
    <Card as="section" aria-label={t("navigator.karbon.summary.eyebrow")}>
      <div className={css.summary}>
        <EyebrowLabel>{t("navigator.karbon.summary.eyebrow")}</EyebrowLabel>
        <CardHead icon={Leaf} iconTone="emisi"
          title={left ? t("navigator.karbon.summary.title", { n: left }) : t("navigator.karbon.summary.done")}
          sub={left ? t("navigator.karbon.summary.lead") : undefined} />
        <ProgressBar value={filled} max={Math.max(total, 1)} tone="emisi" label={t("navigator.karbon.summary.bar")}
          valueText={t("navigator.karbon.summary.value", { filled: number(lang, filled), total: number(lang, total) })} />
      </div>
    </Card>

    {!initial.open && <Banner tone="info">{t("peserta.carbon.form.closed")}</Banner>}
    {initial.storage === "waiting" && <Banner tone="warning">{t("peserta.carbon.form.waiting")}</Banner>}

    {people.length > 0 && <TextField label={t("navigator.karbon.search")} search icon={Search} type="search" enterKeyHint="search" autoComplete="off"
      value={query} onChange={event => setQuery(event.target.value)} />}

    <ScreenSection>
      <EyebrowLabel as="h2">{t("navigator.karbon.list")}</EyebrowLabel>
      {shown.length
        ? <List as="ul" label={t("navigator.karbon.list")}>
          {shown.map(person => <li key={person.id}>
            <ListRow leading={<Avatar name={person.name} photo={person.photo} />} title={person.name} sub={person.department || t("navigator.karbon.row.sub")}
              trailing={canFill && <Button variant="tonal" size="m" className={css.rowAction} onClick={() => openFor(person)} aria-haspopup="dialog">
                {t("navigator.karbon.row.action")}<SrOnly> {t("navigator.karbon.row.for", { name: person.name })}</SrOnly>
              </Button>} />
          </li>)}
        </List>
        : <Card>
          {people.length
            ? <EmptyState size="s" icon={UserSearch} title={t("navigator.karbon.noMatch.title")} headingLevel={3}>{t("navigator.karbon.noMatch.text")}</EmptyState>
            : <EmptyState size="s" icon={Users} title={t("navigator.karbon.empty.title")} headingLevel={3}>{t("navigator.karbon.empty.text")}</EmptyState>}
        </Card>}
    </ScreenSection>

    <p className={karbon.auto}><Info aria-hidden />{t("navigator.karbon.note")}</p>

    <Sheet open={!!target} onClose={() => setTarget(null)} locked={saving} title={target?.name ?? ""} subtitle={t("navigator.karbon.sheet.lead")}
      footer={target && <Button block icon={<Check />} loading={saving} loadingLabel={t("navigator.karbon.saving")} onClick={save}>{t("navigator.karbon.save", { name: target.name })}</Button>}>
      {target && <div className={css.questions}>
        <Question label={t("navigator.karbon.q.travel")}>
          {NAVIGATOR_TRAVEL.map(travel => <Choice key={travel} on={draft.travel === travel}
            onPick={() => setDraft({ ...draft, travel, distance: needsDistance(travel) ? draft.distance : null })}>
            {travel === "rombongan" ? t("peserta.carbon.form.group") : t(`peserta.carbon.form.mode.${travel}`)}
          </Choice>)}
        </Question>
        <Question label={t("navigator.karbon.q.distance")}>
          {draft.travel !== null && !needsDistance(draft.travel)
            ? <p className={css.hint}>{draft.travel === "lainnya" ? t("peserta.carbon.form.ownOther") : t("navigator.karbon.distance.none")}</p>
            : NAVIGATOR_DISTANCE.map(distance => <Choice key={distance} on={draft.distance === distance} onPick={() => setDraft({ ...draft, distance })}>
              {t(`navigator.karbon.distance.${distance}`)}
            </Choice>)}
        </Question>
        <Question label={t("navigator.karbon.q.bottles")}>
          {NAVIGATOR_BOTTLES.map((value, index) => <Choice key={value} on={draft.bottles === value} onPick={() => setDraft({ ...draft, bottles: value })}>
            {index === NAVIGATOR_BOTTLES.length - 1 ? t("navigator.karbon.bottles.more") : number(lang, value)}
          </Choice>)}
        </Question>
        <Question label={t("navigator.karbon.q.charges")}>
          {NAVIGATOR_CHARGES.map((value, index) => <Choice key={value} on={draft.charges === value} onPick={() => setDraft({ ...draft, charges: value })}>
            {index === NAVIGATOR_CHARGES.length - 1 ? t("navigator.karbon.charges.more") : number(lang, value)}
          </Choice>)}
        </Question>
        {tried && !draftComplete(draft) && <p className={karbon.saveError} role="alert">{t("navigator.karbon.incomplete")}</p>}
        {error && <p className={karbon.saveError} role="alert">{error}</p>}
        <p className={karbon.auto}><Info aria-hidden />{t("navigator.karbon.sheet.note", { name: target.name })}</p>
      </div>}
    </Sheet>
  </ScreenContent>;
}

/** One question: its words (the kit's field label) and a row of the calculator's chips. */
function Question({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return <div className={css.question} role="group" aria-labelledby={id}>
    <span id={id} className={karbon.sheetLabel}>{label}</span>
    <div className={karbon.quickRow}>{children}</div>
  </div>;
}

/** One answer: the calculator's quick chip (pressed when chosen). */
function Choice({ on, onPick, children }: { on: boolean; onPick: () => void; children: ReactNode }) {
  return <button type="button" className={karbon.quickChip} aria-pressed={on} onClick={onPick}>{children}</button>;
}
