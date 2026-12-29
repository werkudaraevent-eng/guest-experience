"use client";

import { useRef, useState } from "react";
import { CalendarClock, Check, CircleCheck, Clock, Coffee, Info, Lock, MapPin, RefreshCw, Snowflake, Utensils, ZoomIn } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { fullDayTime, longDate, timeOf } from "@/components/main-wam/pilihan/time";
import { ScreenContent } from "@/components/main-wam/shell";
import { ActionBar, Banner, Button, EmptyState, useToast } from "@/components/main-wam/ui";
import { cx } from "@/components/main-wam/ui/Pressable";
import { shortDateOfInstant } from "@/lib/main-wam/i18n";
import { chosenNames, mealDone, mealTitle, optionName, questionsOf, say, type Meal, type MealPicks, type MealsView } from "@/lib/main-wam/makan";
import { mainWamApi } from "@/lib/routes";
import { failText, MwRequestError, mwRequest } from "../peserta/request";
import { ZoomView, type ZoomImage } from "./ZoomView";
import css from "./meals.module.css";

/*
 * Vote menu makan (owner, 28 Dec 2026): every meal to choose on one page, one day at a time. The days stand on top with
 * their state; a day has its place and time and one or more groups, one pick each. Saving goes per day, so nothing is lost
 * when someone stops halfway; when every day is saved (or the vote has closed) the page shows what was chosen.
 * The panitia can change a menu while people choose (29 Dec 2026): a day whose answer no longer holds says so, with what
 * it was, and a save the new menu refuses brings the new menu.
 */

const ICONS = { panas: Coffee, dingin: Snowflake } as const;
const kept = (meal: Meal, picks: MealPicks, saved: MealPicks) => mealDone(meal, picks) && questionsOf(meal).every(question => picks[question.id] === saved[question.id]);

/** The page: the vote, or that it is not open (hidden by the panitia, or not for this person). */
export function MealsPage({ meals: initial }: { meals: MealsView | null }) {
  const t = useT();
  const toast = useToast();
  const [{ meals, round }, setShown] = useState({ meals: initial, round: 0 });
  /** The menu changed while it was open: the new one, from the start of what is still to choose. */
  async function renew() {
    const { data } = await mwRequest<{ meals: MealsView | null }>(mainWamApi.meals);
    setShown(before => ({ meals: data.meals, round: before.round + 1 }));
    toast.show({ text: t("makan.renewed") });
  }
  if (!meals) return <ScreenContent><EmptyState icon={<Utensils />} title={t("makan.off.title")}>{t("makan.off.body")}</EmptyState></ScreenContent>;
  return <MealsScreen key={round} meals={meals} onStale={renew} />;
}

function MealsScreen({ meals: initial, onStale }: { meals: MealsView; onStale: () => Promise<void> }) {
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const { menu, again } = initial;
  const [picks, setPicks] = useState(initial.picks);
  const [saved, setSaved] = useState(initial.picks);
  const [closed, setClosed] = useState(initial.closed);
  const [current, setCurrent] = useState(() => (menu.find(meal => !mealDone(meal, initial.picks)) ?? menu[0]).id);
  const [summary, setSummary] = useState(() => menu.every(meal => mealDone(meal, initial.picks)));
  const [saving, setSaving] = useState(false);
  const [missing, setMissing] = useState(false);
  const [zoom, setZoom] = useState<ZoomImage | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const until = fullDayTime(initial.closesAt, lang);
  const index = Math.max(0, menu.findIndex(entry => entry.id === current));
  const meal = menu[index];
  const questions = questionsOf(meal);
  const left = questions.filter(question => !picks[question.id]);
  const changed = (entry: Meal) => entry.id in again && !mealDone(entry, saved);
  const next = [...menu.slice(index + 1), ...menu.slice(0, index)].find(entry => !kept(entry, picks, saved));
  const toTop = () => top.current?.scrollIntoView?.({ block: "end" });

  function open(id: string) {
    setCurrent(id); setMissing(false); setSummary(false);
    toTop();
  }

  async function save() {
    if (saving) return;
    if (left.length) {
      setMissing(true);
      document.getElementById(`mw-makan-${left[0].id}`)?.scrollIntoView?.({ block: "center" });
      return;
    }
    const mine = Object.fromEntries(questions.map(question => [question.id, picks[question.id]]));
    setSaving(true);
    try {
      await mwRequest<{ meals: MealsView }>(mainWamApi.meals, { method: "POST", json: { meal: meal.id, picks: mine } });
      setSaved(before => ({ ...before, ...mine }));
      if (next) open(next.id);
      else { setSummary(true); toTop(); }
    } catch (error) {
      // Closed while choosing: what was saved stays, and the page says so.
      if (error instanceof MwRequestError && error.status === 409) { setClosed(true); toTop(); }
      // The menu is not this one any more: bring the new one (when that fails too, the server's own words).
      else if (error instanceof MwRequestError && error.status === 422) await onStale().catch(() => toast.show({ text: failText(error), tone: "error" }));
      else toast.show({ text: failText(error), tone: "error" });
    } finally { setSaving(false); }
  }

  if (summary || closed) return <>
    <div ref={top} />
    <ScreenContent>
      {closed ? <Banner icon={<Lock />} title={t("makan.closed.title")}>{t("makan.closed.body")}</Banner>
        : <Banner tone="success" title={t("makan.saved.title")}>{t("makan.saved.until", { when: until })}</Banner>}
      {menu.map(entry => {
        const renew = changed(entry);
        const [food, ...more] = renew ? [t("makan.again.closed"), t("makan.again.before", { what: again[entry.id] })] : chosenNames(entry, saved, t);
        const picture = renew ? undefined : entry.groups.flatMap(group => group.options.filter(option => option.id === saved[group.id])).find(option => option.image)?.image;
        const title = mealTitle(entry, t);
        return <section key={entry.id} className={css.receipt} aria-label={title}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static file */}
          {picture && <img src={picture} alt="" width={72} height={72} className={css.receiptPhoto} />}
          <div className={css.receiptText}>
            <p className={css.receiptMeal}>{title}</p>
            <p className={css.receiptPick}>{food ?? t("makan.closed.none")}</p>
            {more.length > 0 && <p className={css.receiptMore}>{more.join(", ")}</p>}
          </div>
          {!closed && <Button variant="secondary" onClick={() => open(entry.id)} aria-label={t("makan.changeMeal", { what: title })}>{t("makan.change")}</Button>}
        </section>;
      })}
    </ScreenContent>
  </>;

  return <>
    <div ref={top} />
    <nav className={css.days} aria-label={t("makan.days")}>
      {menu.map(entry => {
        const ok = kept(entry, picks, saved);
        return <button key={entry.id} type="button" className={css.day} aria-current={entry.id === meal.id ? "step" : undefined} onClick={() => open(entry.id)}>
          <span className={css.dayName}>{`Day ${entry.day}`}{ok && <CircleCheck aria-hidden />}</span>
          <span className={css.dayDate}>{shortDateOfInstant(lang, new Date(entry.start))}</span>
          {ok && <span className={css.sr}>, {t("makan.daySaved")}</span>}
        </button>;
      })}
    </nav>
    <ScreenContent>
      <section className={css.meal} aria-labelledby="mw-makan-judul">
        <div className={css.head}>
          <h2 id="mw-makan-judul" className={css.title}>{mealTitle(meal, t)}</h2>
          <p className={css.fact}><MapPin aria-hidden />{meal.place}</p>
          <p className={css.fact}><Clock aria-hidden />{t("makan.when", { date: longDate(meal.start, lang), from: timeOf(meal.start, lang), to: timeOf(meal.end, lang) })}</p>
          <p className={css.fact}><CalendarClock aria-hidden />{t("makan.until", { when: until })}</p>
        </div>
        {changed(meal) && <Banner tone="warning" icon={<RefreshCw />} title={t("makan.again.title")}>{t("makan.again.body", { what: again[meal.id] })}</Banner>}
        {meal.notice && <Banner icon={<Info />}>{say(meal.notice, t)}</Banner>}

        {questions.map(group => {
          const empty = missing && !picks[group.id];
          return <div key={group.id} id={`mw-makan-${group.id}`} className={css.group}>
            <h3 className={css.groupTitle}>{say(group.label, t)}{empty && <span className={css.missing} role="alert">{t("makan.missing")}</span>}</h3>
            <div role="radiogroup" aria-label={`${mealTitle(meal, t)}, ${say(group.label, t)}`} className={cx(css.tiles, empty && css.empty)}>
              {group.options.map(option => {
                const Icon = group.temperature && ICONS[option.id as keyof typeof ICONS];
                const name = optionName(group, option, t);
                return <div key={option.id} className={css.tile}>
                  <label className={css.pick}>
                    <input type="radio" name={`mw-makan-${group.id}`} checked={picks[group.id] === option.id} onChange={() => setPicks(before => ({ ...before, [group.id]: option.id }))} />
                    {/* eslint-disable-next-line @next/next/no-img-element -- a small static file */}
                    {option.image && <img src={option.image} alt="" width={240} height={180} decoding="async" className={css.photo} />}
                    <span className={css.words}>
                      {Icon && <Icon aria-hidden className={css.icon} />}
                      <span className={css.name}>{say(option.label, t)}{option.detail && <span className={css.detail}>{say(option.detail, t)}</span>}</span>
                      <span className={css.mark} aria-hidden><Check /></span>
                    </span>
                  </label>
                  {option.image && <button type="button" className={css.zoom} onClick={() => setZoom({ src: option.image!, alt: name, width: 390, height: 390 })} aria-label={t("makan.zoom", { what: name })}>
                    <span><ZoomIn aria-hidden /></span>
                  </button>}
                </div>;
              })}
            </div>
          </div>;
        })}
      </section>
    </ScreenContent>

    <ActionBar note={left.length ? t("makan.missingList", { what: left.map(question => say(question.label, t)).join(", ") }) : t("makan.savedCount", { n: menu.filter(entry => kept(entry, picks, saved)).length, m: menu.length })}>
      <Button block onClick={save} loading={saving} loadingLabel={t("makan.saving")}>{next ? t("makan.saveNext", { day: next.day }) : t("makan.save")}</Button>
    </ActionBar>
    <ZoomView image={zoom} onClose={() => setZoom(null)} />
  </>;
}
