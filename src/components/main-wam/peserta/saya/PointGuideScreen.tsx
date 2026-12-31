"use client";

import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent } from "@/components/main-wam/shell";
import { TextLink } from "@/components/main-wam/ui";
import { number } from "@/lib/main-wam/i18n";
import { facePoints, instanEarns, interactionEarns, type PointRules } from "@/lib/main-wam/poin";
import { mainWamPath } from "@/lib/routes";
import css from "./poin.module.css";

type Source = { name: string; note?: string; mine: string; team: string };

/**
 * Panduan misi (owner, 25 Dec 2026), reached from Misi: the one guide, how to do a mission and how points count, with
 * the numbers Admin set. No figure of the person or the team here: those are in Rincian poin (PointHistoryScreen).
 */
export function PointGuideScreen({ rules, fair = false }: { rules: PointRules; /** Migration 202612310030 is in: points follow the quality, and shrink with the count. */ fair?: boolean }) {
  const t = useT();
  const { lang } = useLang();
  const plus = (n: number) => `+${number(lang, n)}`;
  // Done alone: whole for the person, the average of all members for the team (owner, 26 Dec 2026).
  const alone = (value: string) => ({ mine: value, team: t("poin.guide.average") });
  const gratitude = rules.gratitudeMin === rules.gratitudeMax ? plus(rules.gratitudeMax) : t("poin.how.gratitudeValue", { min: number(lang, rules.gratitudeMin), max: number(lang, rules.gratitudeMax) });
  const pause = rules.momenCooldownMin > 0 ? t("poin.guide.pause", { min: number(lang, rules.momenCooldownMin) }) : undefined;
  const steps = [
    [t("poin.guide.step1"), t("poin.guide.step1Text")],
    [t("poin.guide.step2"), t("poin.guide.step2Text")],
    [t("poin.guide.step3"), t("poin.guide.step3Text")],
    [t("poin.guide.step4"), t("poin.guide.step4Text")],
  ];
  const { reaction, comment, dailyMax, halfUntil } = interactionEarns(rules);
  const together = reaction > 0 && comment > 0;
  const perDay = t(halfUntil ? (together ? "poin.guide.fullTogether" : "poin.guide.full") : together ? "poin.guide.dailyTogether" : "poin.guide.daily", { max: number(lang, dailyMax) });
  // A rule Admin set to 0 earns nothing, so it has no row.
  const sources: Source[] = [
    { name: t("poin.guide.misiKelompok"), mine: t("poin.guide.split"), team: t("poin.guide.whole") },
    { name: t("poin.guide.misiMandiri"), ...alone(t("poin.guide.whole")) },
    ...(rules.momenPoints > 0 ? [{ name: t("poin.how.momen"), note: pause, ...alone(plus(rules.momenPoints)) }] : []),
    ...(facePoints(rules) > rules.momenPoints ? [{ name: t("poin.guide.face"), note: t("poin.guide.faceNote"), ...alone(plus(facePoints(rules))) }] : []),
    ...(instanEarns(rules) > 0 ? [{ name: t("poin.kind.instan"), note: t("poin.guide.daily", { max: number(lang, rules.instanDailyMax) }), ...alone(plus(instanEarns(rules))) }] : []),
    ...(rules.gratitudeMax > 0 ? [{ name: t("poin.guide.gratitude"), note: pause, ...alone(gratitude) }] : []),
    ...(reaction > 0 ? [{ name: t("poin.guide.reaction"), note: perDay, ...alone(plus(reaction)) }] : []),
    ...(comment > 0 ? [{ name: t("poin.guide.comment"), note: reaction > 0 ? t("poin.guide.perPhoto") : `${t("poin.guide.perPhoto")}. ${perDay}`, ...alone(plus(comment)) }] : []),
    ...(rules.karbonPoints > 0 ? [{ name: t("poin.kind.karbon"), note: t("poin.guide.once"), ...alone(plus(rules.karbonPoints)) }] : []),
    // The games on the train are played alone (the average); the others are the kelompok's own.
    { name: t("poin.guide.gameTrain"), ...alone(t("poin.guide.none")) },
    { name: t("poin.guide.game"), mine: t("poin.guide.none"), team: t("poin.guide.whole") },
  ];

  const fairness = [
    t("poin.guide.fairFree"),
    ...(rules.momenPoints > 0 ? [rules.momenDoubtPoints > 0 ? t("poin.guide.fairPost", { doubt: number(lang, Math.min(rules.momenDoubtPoints, rules.momenPoints)) }) : t("poin.guide.fairPostNone")] : []),
    ...(halfUntil && (reaction > 0 || comment > 0) ? [t("poin.guide.fairScale", { max: number(lang, dailyMax), half: number(lang, halfUntil) })] : []),
    ...(reaction > 0 || comment > 0 ? [t("poin.guide.fairBot")] : []),
  ];

  return <ScreenContent className={css.page}>
    <section className={css.section} aria-labelledby="panduan-cara">
      <h2 id="panduan-cara" className={css.guideTitle}>{t("poin.guide.steps")}</h2>
      <ol className={css.steps}>{steps.map(([title, text]) => <li key={title}><b>{title}</b><span>{text}</span></li>)}</ol>
    </section>
    <section className={css.section} aria-labelledby="panduan-poin">
      <h2 id="panduan-poin" className={css.guideTitle}>{t("poin.guide.count")}</h2>
      <p className={css.text}>{t("poin.guide.countText")}</p>
      <table className={css.table}>
        <thead><tr><th scope="col">{t("poin.guide.from")}</th><th scope="col">{t("poin.guide.mine")}</th><th scope="col">{t("poin.guide.team")}</th></tr></thead>
        <tbody>{sources.map(source => <tr key={source.name}>
          <th scope="row">{source.name}{source.note && <small>{source.note}</small>}</th><td>{source.mine}</td><td>{source.team}</td>
        </tr>)}</tbody>
      </table>
      <p className={css.example}><b>{t("poin.guide.example")}</b> {t("poin.guide.exampleText")}</p>
      <TextLink href={mainWamPath.teamPoints} chevron>{t("poin.tim.link")}</TextLink>
    </section>
    {fair && <section className={css.section} aria-labelledby="panduan-adil">
      <h2 id="panduan-adil" className={css.guideTitle}>{t("poin.guide.fair")}</h2>
      {fairness.map(text => <p key={text} className={css.text}>{text}</p>)}
    </section>}
  </ScreenContent>;
}
