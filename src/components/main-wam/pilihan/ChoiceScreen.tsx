"use client";

import { useState } from "react";
import { Check, CircleCheck, Clock, Lock } from "lucide-react";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent } from "@/components/main-wam/shell";
import { ActionBar, Banner, Button, Card, EyebrowLabel, Pill, useToast } from "@/components/main-wam/ui";
import { cx } from "@/components/main-wam/ui/Pressable";
import { answerProblem, type ChoiceOptionView, type ChoiceView } from "@/lib/main-wam/pilihan";
import { mainWamApi } from "@/lib/routes";
import { failText, MwRequestError, mwRequest } from "../peserta/request";
import { dayTime, fullDayTime, timeOf } from "./time";
import css from "./pilihan.module.css";

/** "Nasi, tumis sayur · sisa 3 dari 15", or "Penuh · 8 dari 8 terisi" for an option others filled. */
export function useOptionSub() {
  const t = useT();
  return (option: ChoiceOptionView) => {
    if (option.full && option.stock !== null) return t("pilihan.full", { m: option.stock });
    const stock = option.stock !== null && option.left !== null ? t("pilihan.left", { n: option.left, m: option.stock }) : "";
    return [option.detail, stock].filter(Boolean).join(" · ");
  };
}

/** The bar under a count (decorative: the words say the numbers). */
export function CountBar({ value, max }: { value: number; max: number }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return <span className={css.bar} aria-hidden><span className={css.barFill} style={{ width: `${percent}%` }} /></span>;
}

/**
 * One choice as a peserta answers it (P02–P06, FigCraft batch9az): the closing time as a chip, what
 * to do, and the options (a radio for "satu", a checkbox up to maxPicks for "beberapa"); an option
 * others filled is dimmed and cannot be picked. Saved, it turns into the green card with what I
 * picked and until when it can change ("Tempatmu sudah aman" when the pick holds a place), and the
 * count under it. An option with a photo (a menu) shows it before its name. When someone took the last place in between, the server's words show on top and the
 * options are read again. Closed: read-only, with my pick.
 */
export function ChoiceScreen({ choice: initial }: { choice: ChoiceView }) {
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const optionSub = useOptionSub();
  const [choice, setChoice] = useState(initial);
  const [picked, setPicked] = useState<string[]>(() => initial.options.filter(option => option.mine).map(option => option.id));
  const [editing, setEditing] = useState(!initial.answeredAt);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const mine = choice.options.filter(option => option.mine);
  const stocked = mine.filter(option => option.stock !== null);
  const many = choice.mode === "beberapa";
  const showSaved = !choice.closed && !!choice.answeredAt && !editing;
  const names = (options: ChoiceOptionView[]) => options.map(option => option.label).join(", ");

  function toggle(id: string) {
    setProblem(null);
    if (!many) { setPicked([id]); return; }
    if (picked.includes(id)) setPicked(picked.filter(item => item !== id));
    else if (picked.length >= choice.maxPicks) setProblem(t("pilihan.hint.beberapa", { n: choice.maxPicks }));
    else setPicked([...picked, id]);
  }

  async function reread() {
    try {
      const { data } = await mwRequest<{ choice: ChoiceView }>(mainWamApi.choice(choice.id));
      setChoice(data.choice);
      setPicked(current => current.filter(id => data.choice.options.some(option => option.id === id && !option.full)));
    } catch { /* The banner already says what happened; the options on screen stay. */ }
  }

  async function save() {
    if (saving) return;
    const why = answerProblem(choice, picked);
    if (why) { setProblem(why); return; }
    setSaving(true);
    setProblem(null);
    try {
      const { data } = await mwRequest<{ choice: ChoiceView }>(mainWamApi.choice(choice.id), { method: "POST", json: { optionIds: picked } });
      setChoice(data.choice);
      setPicked(data.choice.options.filter(option => option.mine).map(option => option.id));
      setEditing(false);
    } catch (error) {
      if (error instanceof MwRequestError && error.status === 409) {
        setProblem(error.message);
        await reread();
      } else toast.show({ text: failText(error), tone: "error" });
    } finally { setSaving(false); }
  }

  function cancel() {
    setPicked(mine.map(option => option.id));
    setProblem(null);
    setEditing(false);
  }

  const chip = choice.closed
    ? <Pill icon={<Lock />}>{t("pilihan.closed")}</Pill>
    : <Pill icon={<Clock />}>{t("pilihan.closesAt", { when: dayTime(choice.closesAt, lang) })}</Pill>;

  return <>
    <ScreenContent>
      <h2 className={css.title}>{choice.title}</h2>
      {problem && <Banner tone="error">{problem}</Banner>}
      {choice.allTaken && !choice.closed && !problem && <Banner tone="warning">{t("pilihan.allTaken")}</Banner>}

      {showSaved ? <>
        <section className={css.saved} aria-labelledby="mw-pilihan-tersimpan">
          <div className={css.savedHead}>
            <CircleCheck aria-hidden />
            <div className={css.savedText}>
              <h3 id="mw-pilihan-tersimpan" className={css.savedTitle}>{stocked.length ? t("pilihan.safe.title") : t("pilihan.saved.title")}</h3>
              <p className={css.savedLine}>{stocked.length
                ? mine.map(option => [option.label, option.detail].filter(Boolean).join(" · ")).join(", ")
                : t("pilihan.saved.line", { what: names(mine), time: timeOf(choice.answeredAt ?? choice.closesAt, lang) })}</p>
            </div>
          </div>
          <Button block variant="secondary" onClick={() => setEditing(true)}>{t("pilihan.change")}</Button>
          <p className={css.savedLine}>{stocked.length
            ? t("pilihan.safe.until", { when: dayTime(choice.closesAt, lang) })
            : t("pilihan.saved.until", { when: fullDayTime(choice.closesAt, lang) })}</p>
        </section>
        <Counts choice={choice} />
      </> : <>
        <div className={css.chips}>{chip}</div>
        {choice.closed
          ? <section className={cx(css.saved, css.closedCard)} aria-labelledby="mw-pilihan-tutup">
            <div className={css.savedHead}>
              <Lock aria-hidden />
              <div className={css.savedText}>
                <h3 id="mw-pilihan-tutup" className={css.savedTitle}>{t("pilihan.closedCard.title")}</h3>
                <p className={css.savedLine}>{mine.length ? t("pilihan.closedCard.mine", { what: names(mine) }) : t("pilihan.closedCard.none")}</p>
              </div>
            </div>
          </section>
          : <>
            {choice.body && <p className={css.text}>{choice.body}</p>}
            <p className={css.text}>{many ? t("pilihan.hint.beberapa", { n: choice.maxPicks }) : t("pilihan.hint.satu")}</p>
          </>}
        <fieldset className={css.options}>
          <legend>{t("pilihan.options")}</legend>
          {choice.options.map(option => {
            const checked = picked.includes(option.id);
            const sub = optionSub(option);
            return <label key={option.id} className={css.option}>
              <input className={css.input} type={many ? "checkbox" : "radio"} name={`mw-pilihan-${choice.id}`} value={option.id} checked={checked}
                disabled={choice.closed || choice.allTaken || (option.full && !checked)} onChange={() => toggle(option.id)} />
              {/* eslint-disable-next-line @next/next/no-img-element -- a small static file, already at its size */}
              {option.image && <img className={css.photo} src={option.image} alt="" width={240} height={240} loading="lazy" decoding="async" />}
              <span className={css.optionText}>
                <span className={css.optionTitle}>{option.label}</span>
                {sub && <span className={css.optionSub}>{sub}</span>}
              </span>
              <span className={cx(css.mark, many && css.markBox)} aria-hidden><Check /></span>
            </label>;
          })}
        </fieldset>
        {choice.closed && <Counts choice={choice} />}
      </>}
    </ScreenContent>

    {!choice.closed && !choice.allTaken && !showSaved && <ActionBar row={!!choice.answeredAt}>
      {choice.answeredAt && <Button variant="secondary" block onClick={cancel} disabled={saving}>{t("pilihan.cancel")}</Button>}
      <Button block onClick={save} loading={saving} loadingLabel={t("pilihan.saving")}>{t("pilihan.save")}</Button>
    </ActionBar>}
  </>;
}

/** The count card: how many of the people it reached have chosen, or, for a pick with a stock, how full that place is. */
function Counts({ choice }: { choice: ChoiceView }) {
  const t = useT();
  const place = choice.options.find(option => option.mine && option.stock !== null);
  if (place && place.stock !== null) return <Card as="section" aria-label={place.label}>
    <div className={css.count}>
      <EyebrowLabel>{place.label}</EyebrowLabel>
      <p className={css.big}><span className={css.bigValue}>{place.taken}</span><span className={css.bigUnit}>{t("pilihan.places.of", { m: place.stock })}</span></p>
      <CountBar value={place.taken} max={place.stock} />
      <p className={css.text}>{t("pilihan.places.note")}</p>
    </div>
  </Card>;
  return <Card as="section" aria-label={t("pilihan.count.eyebrow")}>
    <div className={css.count}>
      <EyebrowLabel>{t("pilihan.count.eyebrow")}</EyebrowLabel>
      <p className={css.big}><span className={css.bigValue}>{choice.answered}</span><span className={css.bigUnit}>{t("pilihan.count.of", { m: choice.reached })}</span></p>
      <CountBar value={choice.answered} max={choice.reached} />
      <p className={css.text}>{t("pilihan.count.note")}</p>
    </div>
  </Card>;
}
