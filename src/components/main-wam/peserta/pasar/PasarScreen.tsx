"use client";

import { useEffect, useState } from "react";
import { Circle, CircleCheck, ClipboardList, Lightbulb, PackageSearch, Store } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { useServerState } from "@/components/main-wam/panitia/api";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Card, List, ListRow, ProgressBar, SectionHeader, Segmented, Sheet, TextField, useToast } from "@/components/main-wam/ui";
import { PASAR_ANSWER_MAX, PASAR_PARTS, PASAR_QUESTIONS, type PasarAnswer, type PasarQuestion, type PasarSave, type PasarSheet } from "@/lib/main-wam/pasar";
import { mainWamApi } from "@/lib/routes";
import { failText, mwRequest, MwRequestError } from "../request";
import css from "./pasar.module.css";

/** The members' phones ask at their own moments, only while the worksheet is on screen. */
const POLL_MS = 45_000;
const JITTER_MS = 15_000;

const PART_ICONS = { produk: <PackageSearch />, penjual: <Store />, ide: <Lightbulb /> };
const MARKET = ["1", "2", "3", "4"] as const;
const LAB = ["1", "2", "3", "4", "5"] as const;

type Answered = { sheet: PasarSheet | null };
type Drafts = Partial<Record<PasarQuestion, string>>;

/** The Pasar Loop + AI Lab (owner, 29 Dec 2026): what to look into about the product found at the market, and the worksheet the kelompok fills in together. */
export function PasarScreen({ initial, hidden = false, start = "panduan" }: { /** Null: only the guide (no kelompok, or CoE). */ initial: PasarSheet | null; hidden?: boolean; start?: "panduan" | "worksheet" }) {
  const t = useT();
  const [sheet, setSheet] = useServerState(initial);
  const [view, setView] = useState(start);
  const [stale, setStale] = useState(false);
  const [editing, setEditing] = useState<PasarQuestion | null>(null);
  const [drafts, setDrafts] = useState<Drafts>({});
  const filling = !!sheet && view === "worksheet";

  useEffect(() => {
    if (!filling) return;
    let live = true;
    const read = () => {
      if (document.visibilityState !== "visible") return;
      mwRequest<Answered>(mainWamApi.pasar).then(({ data }) => { if (live) { setSheet(data.sheet); setStale(false); } }).catch(() => { if (live) setStale(true); });
    };
    const timer = window.setInterval(read, POLL_MS + Math.random() * JITTER_MS);
    document.addEventListener("visibilitychange", read);
    return () => { live = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", read); };
  }, [filling, setSheet]);

  const open = (next: typeof view) => { setView(next); window.scrollTo?.({ top: 0 }); };
  const keepDraft = (question: PasarQuestion, text: string | null) => setDrafts(({ [question]: _old, ...rest }) => { void _old; return text === null ? rest : { ...rest, [question]: text }; });

  return <ScreenContent>
    {hidden && <Banner tone="info">{t("pasar.hidden")}</Banner>}
    {sheet && <Segmented label={t("pasar.view")} value={view} onChange={open} options={[{ value: "panduan", label: t("pasar.guide") }, { value: "worksheet", label: t("pasar.sheet") }]} />}
    {filling
      ? <Worksheet sheet={sheet} drafts={drafts} stale={stale} onEdit={setEditing} />
      : <Guide onFill={sheet ? () => open("worksheet") : null} />}
    {sheet && editing && <AnswerSheet key={editing} question={editing} answer={sheet.answers[editing]} draft={drafts[editing]} onDraft={text => keepDraft(editing, text)} onSheet={setSheet} onClose={() => setEditing(null)} />}
  </ScreenContent>;
}

function Guide({ onFill }: { onFill: (() => void) | null }) {
  const t = useT();
  return <>
    <Card as="section" aria-labelledby="mw-pasar-tugas" className={css.goal}>
      <h2 id="mw-pasar-tugas" className={css.goalHead}>{t("pasar.goal")}</h2>
      <p className={css.goalText}>{t("pasar.goalText")}</p>
      <p className={css.note}>{t("pasar.example")}</p>
    </Card>
    <section className={css.section}>
      <SectionHeader title={t("pasar.look")} />
      <List>{PASAR_PARTS.map(({ key }) => <ListRow key={key} icon={PART_ICONS[key]} title={t(`pasar.part.${key}`)} sub={t(`pasar.look.${key}`)} />)}</List>
    </section>
    <section className={css.section}>
      <SectionHeader title={t("pasar.market")} />
      <Card><ul className={css.points}>{MARKET.map(n => <li key={n}>{t(`pasar.market.${n}`)}</li>)}</ul></Card>
    </section>
    <section className={css.section}>
      <SectionHeader title={t("pasar.lab")} />
      <Card><ol className={css.points}>{LAB.map(n => <li key={n}>{t(`pasar.lab.${n}`)}</li>)}</ol></Card>
    </section>
    {onFill && <Button block icon={<ClipboardList />} onClick={onFill}>{t("pasar.toSheet")}</Button>}
  </>;
}

function Worksheet({ sheet: { group, answers }, drafts, stale, onEdit }: { sheet: PasarSheet; drafts: Drafts; stale: boolean; onEdit: (question: PasarQuestion) => void }) {
  const t = useT();
  const done = PASAR_QUESTIONS.filter(question => answers[question]?.text).length;
  return <>
    {stale && <Banner tone="offline">{t("pasar.stale")}</Banner>}
    <div className={css.head}>
      <p className={css.note}>{t("pasar.shared", { team: group.name })}</p>
      <ProgressBar value={done} max={PASAR_QUESTIONS.length} label={t("pasar.progress", { done, all: PASAR_QUESTIONS.length })} />
    </div>
    {PASAR_PARTS.map(({ key, questions }) => <section key={key} className={css.section}>
      <SectionHeader title={t(`pasar.part.${key}`)} />
      <List inset={0} className={css.list}>{questions.map(question => {
        const text = answers[question]?.text;
        return <ListRow key={question} leading={text ? <CircleCheck aria-hidden className={css.done} /> : <Circle aria-hidden />} title={t(`pasar.q.${question}`)}
          sub={<><span className={css.answer}>{text || t("pasar.empty")}</span>{drafts[question] !== undefined && <span className={css.draft}>{t("pasar.draft")}</span>}</>} onClick={() => onEdit(question)} />;
      })}</List>
    </section>)}
  </>;
}

/** One question. What was typed stays when the sheet is closed or a save fails, and another member's newer answer is shown before it is replaced. */
function AnswerSheet({ question, answer, draft, onDraft, onSheet, onClose }: { question: PasarQuestion; answer: PasarAnswer | undefined; draft: string | undefined; onDraft: (text: string | null) => void; onSheet: (sheet: PasarSheet | null) => void; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  // The answer on screen when it was opened: a save replaces this one only.
  const [seen, setSeen] = useState(answer);
  const [newer, setNewer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const text = draft ?? seen?.text ?? "";

  async function save() {
    if (busy) return;
    if (text.trim() === (seen?.text ?? "")) { onDraft(null); onClose(); return; }
    setBusy(true);
    setError("");
    try {
      const { data } = await mwRequest<Answered>(mainWamApi.pasar, { method: "PUT", json: { question, text, seen: seen?.at ?? null } satisfies PasarSave });
      onSheet(data.sheet);
      onDraft(null);
      toast.show({ text: t("pasar.saved"), tone: "success" });
      onClose();
    } catch (problem) {
      setError(failText(problem));
      if (problem instanceof MwRequestError && problem.status === 409) {
        const latest = await mwRequest<Answered>(mainWamApi.pasar).then(({ data }) => data.sheet, () => null);
        if (latest) { onSheet(latest); setSeen(latest.answers[question]); setNewer(latest.answers[question]?.text ?? ""); onDraft(text); }
      }
      setBusy(false);
    }
  }

  return <Sheet open onClose={onClose} locked={busy} title={t(`pasar.q.${question}`)} footer={<Button block loading={busy} loadingLabel={t("pasar.saving")} onClick={save}>{t("pasar.save")}</Button>}>
    <div className={css.form}>
      {newer !== null && <Banner tone="warning" title={t("pasar.newer")}><span className={css.answer}>{newer || t("pasar.newerEmpty")}</span><br />{t("pasar.newerNote")}</Banner>}
      <TextField multiline rows={5} label={t("pasar.answer")} help={t(`pasar.h.${question}`)} error={error || undefined} showCount maxLength={PASAR_ANSWER_MAX} value={text} onChange={event => onDraft(event.target.value)} />
    </div>
  </Sheet>;
}
