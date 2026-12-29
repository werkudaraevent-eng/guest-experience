"use client";

import { useState } from "react";
import { CircleHelp, Equal, Footprints, Globe2, TrendingDown, TrendingUp, Users } from "lucide-react";
import { answerOfDraft, carbonPageFromModel, draftOf, draftProblems, sameDraft, type CarbonDraft, type CarbonPageModel, type CarbonPageView, type PersonalCarbonView } from "@/lib/main-wam/peserta/carbon-saya";
import { CARBON_GUIDE_SLUG } from "@/lib/main-wam/peserta/carbon-training";
import type { CarbonTravel } from "@/lib/pra-wam/carbon";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { useLang, useT } from "@/components/main-wam/i18n";
import { failText, mwRequest } from "@/components/main-wam/peserta/request";
import { ScreenContent, ShellActions } from "@/components/main-wam/shell";
import { Button, Card, EmptyState, List, ListRow, Pill, Sheet, useToast } from "@/components/main-wam/ui";
import { CarbonBar, swatchClass } from "./CarbonBar";
import { CarbonData, CarbonForm } from "./CarbonForm";
import { CarbonTour, tourTarget } from "./CarbonTour";
import { SourceIcon } from "./SourceIcon";
import css from "./karbon.module.css";

/**
 * Jejak karbon (E01; opened from Beranda or Saya; owner, 26 Dec 2026: one figure, one place per thing, the guide apart).
 * From the top: the person's own figure (kg CO₂e, against the participants' average, one bar with its parts in words; it
 * follows what they type), "Kamu isi" (what only they know, with Simpan right under it), "Dari data acara" (what the
 * committee filled), and a row that opens the whole event's numbers in a sheet. How to fill it in, how it is counted, the
 * small steps and the factors are in Panduan Jejak karbon (the top bar), never here. Only the person's own numbers and the
 * totals: no other name. `sample` (previews, demo): "Contoh", and nothing is saved.
 */
export function CarbonScreen({ model, overallOpen = false, sample = false, initialSheet = false, tour = "off", karbonPoints = null, navigatorHelp = false }: {
  model: CarbonPageModel;
  /** Previews: the "Seluruh acara" sheet already open. */
  overallOpen?: boolean;
  sample?: boolean;
  /** Previews: the "Berangkat sendiri" sheet open from the start. */
  initialSheet?: boolean;
  /**
   * The tour (KONTRAK 44): "auto" shows it when the guide's "Tunjukkan di layar" just asked for it (the page uses this), a number
   * starts at that stop (previews), "off" (default: tests of the calculator) never shows it.
   */
  tour?: "auto" | "off" | number;
  /** The points for filling it in (Admin's rules): a one-line note under "Kamu isi" while answers are taken. Null/absent: no note. */
  karbonPoints?: number | null;
  /** Navigator WAM (23 Dec 2026): a row to the list of participants who have not filled theirs. */
  navigatorHelp?: boolean;
}) {
  const t = useT();
  const { lang } = useLang();
  const toast = useToast();
  const [saved, setSaved] = useState<CarbonTravel | null>(model.answer);
  const [draft, setDraft] = useState<CarbonDraft>(() => draftOf(model.answer));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [allOpen, setAllOpen] = useState(overallOpen);
  // What is counted: the draft, but an own trip that is not complete counts as the group's (Pra WAM's rule).
  const problems = draftProblems(draft);
  const counted = answerOfDraft(problems.own ? { ...draft, own: null } : draft, new Date(model.now));
  const { mine, overall, result } = carbonPageFromModel(model, counted, lang);
  const dirty = !sameDraft(draft, draftOf(saved));

  async function save() {
    if (saving || problems.any) return;
    setSaving(true);
    setError("");
    try {
      const answer = answerOfDraft(draft);
      if (sample) { await new Promise(resolve => setTimeout(resolve, 400)); setSaved(answer); }
      else {
        const { data } = await mwRequest<CarbonTravel>(mainWamApi.carbon, { method: "PUT", json: { own: answer.own, bottles: answer.bottles, laptopHours: answer.laptopHours, phoneCharges: answer.phoneCharges } });
        setSaved(data);
      }
      toast.show({ text: t("peserta.carbon.form.saved"), tone: "success" });
    } catch (problem) { setError(failText(problem)); } finally { setSaving(false); }
  }

  return <>
  <ScreenContent className={css.page}>
    <ShellActions>
      <Button size="m" variant="secondary" icon={<CircleHelp />} href={mainWamPath.guide(CARBON_GUIDE_SLUG)}>{t("peserta.carbon.guideButton")}</Button>
    </ShellActions>

    {mine.kind === "ada" && result
      ? <>
        <div data-tour="angka" className={tourTarget}><Figure mine={mine} status={sample ? "sample" : dirty ? "unsaved" : "estimate"} /></div>
        <div data-tour="isi" className={tourTarget}>
          <CarbonForm result={result} draft={draft} onDraft={setDraft} open={model.open} storage={model.storage} saving={saving} error={error} onSave={save} points={karbonPoints} sample={sample} initialSheet={initialSheet} />
        </div>
        <div data-tour="data" className={tourTarget}><CarbonData result={result} /></div>
      </>
      : <Card><EmptyState size="s" icon={<Footprints />} title={t("peserta.carbon.me.empty.title")}>{t("peserta.carbon.me.empty.text")}</EmptyState></Card>}

    {overall.kind === "belum" && mine.kind === "belum" && <Card><EmptyState size="s" icon={<Globe2 />} title={t("peserta.carbon.empty.title")}>{t("peserta.carbon.empty.text")}</EmptyState></Card>}
    {(overall.kind === "ada" || navigatorHelp) && <List className={css.wholeEvent}>
      {overall.kind === "ada" && <ListRow leading={<span className={css.sourceIcon}><Globe2 aria-hidden /></span>} title={t("peserta.carbon.all.title")} value={<b className={css.kg}>{`${overall.total.value} ${overall.total.unit}`}</b>} aria-haspopup="dialog" onClick={() => setAllOpen(true)} />}
      {navigatorHelp && <ListRow leading={<span className={css.sourceIcon}><Users aria-hidden /></span>} title={t("navigator.karbon.help.title")} sub={t("navigator.karbon.help.sub")} href={mainWamPath.navigatorCarbon} />}
    </List>}
    {overall.kind === "ada" && <Sheet open={allOpen} onClose={() => setAllOpen(false)} title={t("peserta.carbon.all.title")} subtitle={t("peserta.carbon.updated", { when: overall.updated })}>
      <OverallDetail overall={overall} />
    </Sheet>}
  </ScreenContent>
  {tour !== "off" && <CarbonTour mode={tour} />}
  </>;
}

const COMPARE_ICON = { lower: TrendingDown, near: Equal, higher: TrendingUp } as const;

/** The person's figure: what it is, the number, where it stands against the average, and one bar whose parts are named in words. */
function Figure({ mine, status }: { mine: Extract<PersonalCarbonView, { kind: "ada" }>; status: "sample" | "unsaved" | "estimate" }) {
  const t = useT();
  const Compare = mine.compare && COMPARE_ICON[mine.compare.state];
  return <article className={css.figure} aria-label={t("peserta.carbon.me.eyebrow")}>
    <div className={css.figureHead}>
      <span className={css.figureLabel}><Footprints aria-hidden />{t("peserta.carbon.me.eyebrow")}</span>
      <Pill tone={status === "unsaved" ? "warning" : "neutral"}>{status === "sample" ? t("peserta.carbon.sample") : status === "unsaved" ? t("peserta.carbon.form.unsaved") : t("peserta.carbon.estimate")}</Pill>
    </div>
    <p className={css.total} aria-live="polite"><b>{mine.total.value}</b> <span>{mine.total.unit}</span></p>
    {mine.compare && Compare && <p className={css.compare} data-state={mine.compare.state}><Compare aria-hidden /><span>{mine.compare.text} ({mine.compare.average})</span></p>}
    <CarbonBar sources={mine.sources} tall />
    <ul className={css.parts} aria-label={t("peserta.carbon.sources")}>
      {mine.sources.map(source => <li key={source.key}>
        <span className={`${css.swatch} ${swatchClass(source.swatch)}`} aria-hidden />{source.title} <b>{source.percent > 0 ? `${source.percent}%` : "<1%"}</b>
      </li>)}
    </ul>
    {!mine.complete && <p className={css.assumed}>{t("peserta.carbon.me.assumed")}</p>}
  </article>;
}

/** The whole event, in the sheet: three totals, then one row per source with its share as a thin bar. */
function OverallDetail({ overall }: { overall: Extract<CarbonPageView["overall"], { kind: "ada" }> }) {
  const t = useT();
  const stats = [
    { label: t("peserta.carbon.all.total"), value: `${overall.total.value} ${overall.total.unit}` },
    ...(overall.people ? [{ label: t("peserta.carbon.all.people"), value: overall.people }] : []),
    ...(overall.average ? [{ label: t("peserta.carbon.all.average"), value: overall.average }] : []),
  ];
  return <div className={css.sheetBody}>
    <dl className={css.stats}>
      {stats.map(stat => <div key={stat.label}><dt>{stat.label}</dt><dd>{stat.value}</dd></div>)}
    </dl>
    <h3 className={css.sectionTitle}>{t("peserta.carbon.all.sources")}</h3>
    <ul className={css.sources}>
      {overall.sources.map(source => <li key={source.key}>
        <span className={css.sourceTop}><SourceIcon of={source.key} small /><b>{source.title}</b><span>{source.amount} · {source.percent > 0 ? `${source.percent}%` : "<1%"}</span></span>
        <span className={css.sourceBar} aria-hidden><i className={swatchClass(source.swatch)} style={{ width: `${Math.max(source.percent, 2)}%` }} /></span>
        {source.note && <span className={css.sourceNote}>{source.note}</span>}
      </li>)}
    </ul>
  </div>;
}
