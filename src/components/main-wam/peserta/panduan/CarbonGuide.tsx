"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BedDouble, Calculator, Car, ChevronDown, CupSoda, GraduationCap, Laptop, Layers, Leaf, Lightbulb, Lock, Route, Scale, Smartphone, TrainFront, Utensils, Zap, type LucideIcon } from "lucide-react";
import type { Lang, MessageKey, Vars } from "@/lib/main-wam/i18n";
import { carbonCatalog, type CatalogKey } from "@/lib/main-wam/peserta/carbon";
import { FAQ_KEYS, QUIZ_KEYS, TRAINING_STEPS, trainingExample, type TrainingExample, type TrainingRow, type TrainingStep } from "@/lib/main-wam/peserta/carbon-training";
import { mainWamPath } from "@/lib/routes";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent } from "@/components/main-wam/shell";
import { Banner, Button, Card, Pill, SegmentDots, Sheet, TextLink } from "@/components/main-wam/ui";
import { CarbonBar } from "../karbon/CarbonBar";
import { resetTour } from "../karbon/tour-state";
import karbon from "../karbon/karbon.module.css";
import { Row, RowGroup } from "../saya/Rows";
import css from "./carbon-guide.module.css";

type T = ReturnType<typeof useT>;

/**
 * The names of the buttons and tiles as the Jejak karbon screen itself writes them (peserta.carbon.form.*), so the guide
 * says "ketuk Simpan" with the very word on the screen, in both languages, and follows it when the screen changes.
 */
function ui(t: T): Record<string, string> {
  const modes = (["mobil", "motor", "kereta", "lainnya"] as const).map(mode => t(`peserta.carbon.form.mode.${mode}`));
  return {
    fromData: t("peserta.carbon.form.fromData"), trip: t("peserta.carbon.form.trip"), room: t("peserta.carbon.form.room"), meals: t("peserta.carbon.form.meals"),
    bottles: t("peserta.carbon.form.bottles"), laptop: t("peserta.carbon.form.laptop"), phone: t("peserta.carbon.form.phone"),
    save: t("peserta.carbon.form.save"), unsaved: t("peserta.carbon.form.unsaved"), ownTrip: t("peserta.carbon.form.ownTrip"), edit: t("peserta.carbon.form.ownEdit"),
    group: t("peserta.carbon.form.group"), done: t("peserta.carbon.form.ownDone"), from: t("peserta.carbon.form.ownFrom"), by: t("peserta.carbon.form.ownMode"),
    km: t("peserta.carbon.form.ownKm"), round: t("peserta.carbon.form.ownRound"), modes: modes.join(", "), motor: modes[1], other: modes[3],
    all: t("peserta.carbon.all.title"), catalog: t("peserta.carbon.cat.title"), check: t("peserta.carbon.cat.check"),
    parts: [t("peserta.carbon.source.hotel"), t("peserta.carbon.source.perjalanan"), t("peserta.carbon.me.source.makan"), t("peserta.carbon.me.source.perangkat")].join(", "),
  };
}

const ROW_ICON: Record<TrainingRow["key"], LucideIcon> = { perjalanan: TrainFront, kamar: BedDouble, makan: Utensils, botol: CupSoda, laptop: Laptop, hp: Smartphone, sendiri: Car };
const CATALOG_ICON: Partial<Record<CatalogKey, LucideIcon>> = { kereta: TrainFront, mobil: Car, makan: Utensils, listrik: Zap };

/**
 * Pelatihan Jejak karbon (KONTRAK 44): the built-in Panduan topic, nine short screens of one idea each, in plain words:
 * what a footprint is, how to read the card, what the committee fills in, what you fill in, travelling on your own,
 * the whole-event details and the catalogue, small steps, common questions and a check (tap to reveal, no score).
 * Every number is the example's own (carbon-training.ts, computed with the calculator's functions), every button name is the
 * screen's own word. "Lihat tur lagi" forgets the tour and opens Jejak karbon, where it starts.
 */
export function CarbonGuideScreen({ initialStep = 0, partsOpen = false }: { initialStep?: number; /** Previews: the list of parts open. */ partsOpen?: boolean }) {
  const t = useT();
  const { lang } = useLang();
  const router = useRouter();
  const total = TRAINING_STEPS.length;
  const [index, setIndex] = useState(Math.min(Math.max(Math.round(initialStep), 0), total - 1));
  const [parts, setParts] = useState(partsOpen);
  const heading = useRef<HTMLHeadingElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const step = TRAINING_STEPS[index];
  const example = useMemo(() => trainingExample(lang), [lang]);
  const words = useMemo(() => ui(t), [t]);
  const title = (key: TrainingStep) => t(`karbonGuide.step.${key}` as MessageKey);

  // After the person moves to another part: its title is read out and the screen is back at its top.
  useEffect(() => {
    if (!moved.current) return;
    heading.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView?.({ block: "start", behavior: "auto" });
  }, [index]);

  const go = (next: number) => { moved.current = true; setIndex(Math.min(Math.max(next, 0), total - 1)); setParts(false); };
  const replayTour = () => {
    resetTour();
    router.push(mainWamPath.carbon());
  };
  const last = index === total - 1;

  return <ScreenContent>
    <div className={css.head} ref={top}>
      <Pill icon={<GraduationCap />}>{t("karbonGuide.list.kicker")}</Pill>
      <Button variant="text" size="m" onClick={() => setParts(true)} aria-haspopup="dialog">{t("karbonGuide.parts")}</Button>
    </div>
    <div className={css.progress}>
      <p className={css.part}>{t("karbonGuide.part", { n: index + 1, total })}</p>
      <SegmentDots total={total} current={index + 1} done={index} fill label={t("karbonGuide.part", { n: index + 1, total })} />
    </div>

    <section className={css.step} aria-labelledby="karbon-guide-title">
      <h2 id="karbon-guide-title" ref={heading} tabIndex={-1} className={css.title}>{title(step)}</h2>
      <StepBody step={step} example={example} words={words} t={t} lang={lang} onTour={replayTour} />
    </section>

    <nav className={css.nav} aria-label={t("karbonGuide.partsTitle")}>
      {index > 0 && <Button variant="secondary" icon={<ArrowLeft />} onClick={() => go(index - 1)}>{t("karbonGuide.prev")}</Button>}
      {last
        ? <Button href={mainWamPath.carbon()} icon={<Leaf />}>{t("karbonGuide.openPage")}</Button>
        : <Button onClick={() => go(index + 1)} icon={<ArrowRight />}>{t("karbonGuide.next")}</Button>}
    </nav>

    <Sheet open={parts} onClose={() => setParts(false)} title={t("karbonGuide.partsTitle")} subtitle={t("karbonGuide.partsSub")}>
      <RowGroup>
        {TRAINING_STEPS.map((key, position) => <Row key={key} icon={<Leaf />} title={`${position + 1}. ${title(key)}`} aria-current={position === index ? "step" : undefined} onClick={() => go(position)} />)}
      </RowGroup>
    </Sheet>
  </ScreenContent>;
}

function StepBody({ step, example, words, t, lang, onTour }: { step: TrainingStep; example: TrainingExample; words: Record<string, string>; t: T; lang: Lang; onTour: () => void }) {
  const say = (key: string, vars?: Vars) => t(`karbonGuide.${key}` as MessageKey, { ...words, ...vars });
  const calc = (row: TrainingRow, key: string, extra?: Vars) => say(key, { ...row.vars, ...extra });
  const { rows, facts } = example;

  switch (step) {
    case "apa": return <>
      <p className={css.text}>{say("apa.p1")}</p>
      <p className={css.text}>{say("apa.p2")}</p>
      <Banner tone="info" icon={<Leaf />}>{say("apa.co2e")}</Banner>
    </>;

    case "kartu": return <>
      <p className={css.text}>{say("kartu.lead")}</p>
      <Card as="article" variant="eco" className={`${karbon.main} ${css.sample}`} aria-label={t("karbonGuide.example")}>
        <Leaf aria-hidden className={karbon.mainLeaf} />
        <div className={karbon.mainHead}>
          <span className={karbon.eyebrow}><Leaf aria-hidden />{t("peserta.carbon.me.eyebrow")}</span>
          <span className={karbon.estimate}><i aria-hidden />{t("karbonGuide.example")}</span>
        </div>
        <div className={karbon.figure}><span className={karbon.number}>{example.total.value}</span><span className={karbon.unit}>{example.total.unit}</span></div>
        <CarbonBar sources={example.view.sources} tall label={example.view.barLabel} />
        <ul className={css.legendRows} aria-hidden>{example.view.sources.map(source => <li key={source.key}>{source.title} · {source.amount} · {source.percent}%</li>)}</ul>
      </Card>
      <ul className={css.points}>
        <Point icon={Leaf}>{say("kartu.number")}</Point>
        <Point icon={Layers}>{say("kartu.bar")}</Point>
        <Point icon={Scale}>{say("kartu.compare")}</Point>
        <Point icon={Calculator}>{say("kartu.approx")}</Point>
      </ul>
      <p className={css.small}>{t("karbonGuide.exampleNote")}</p>
    </>;

    case "panitia": return <>
      <p className={css.text}>{say("panitia.lead")}</p>
      <ul className={css.calcs}>
        {(["perjalanan", "kamar", "makan"] as const).map(key => <CalcRow key={key} row={rows[key]} name={words[key === "kamar" ? "room" : key === "perjalanan" ? "trip" : "meals"]}
          line={calc(rows[key], `panitia.${key}`)} sub={say(`panitia.${key}Sub`)} lock={words.fromData} />)}
      </ul>
      <div className={css.callout}>
        <h3>{say("panitia.whyTitle")}</h3>
        <p>{say("panitia.why")}</p>
        <TextLink href={mainWamPath.help} chevron>{say("panitia.help")}</TextLink>
      </div>
      <p className={css.small}>{t("karbonGuide.exampleNote")}</p>
    </>;

    case "isi": return <>
      <p className={css.text}>{say("isi.lead")}</p>
      <ul className={css.calcs}>
        <CalcRow row={rows.botol} name={words.bottles} line={calc(rows.botol, "isi.botol")} />
        <CalcRow row={rows.laptop} name={words.laptop} line={calc(rows.laptop, "isi.laptop")} />
        <CalcRow row={rows.hp} name={words.phone} line={calc(rows.hp, "isi.hp")} />
      </ul>
      <p className={css.small}>{say("isi.sum", { kg: example.extrasText })}</p>
      <div className={css.block}>
        <h3 className={css.subhead}>{say("isi.stepsTitle")}</h3>
        <Steps items={[say("isi.step1"), say("isi.step2"), say("isi.step3")]} />
      </div>
      <p className={css.small}>{say("isi.limits", { maxBottles: facts.limits.bottles, maxHours: facts.limits.laptopHours, maxCharges: facts.limits.phoneCharges })}</p>
      <Banner tone="info" icon={<Zap />}>{say("isi.grid", { grid: facts.grid })}</Banner>
    </>;

    case "sendiri": return <>
      <p className={css.text}>{say("sendiri.when")}</p>
      <div className={css.block}>
        <h3 className={css.subhead}>{say("sendiri.stepsTitle")}</h3>
        <Steps items={[say("sendiri.step1"), say("sendiri.step2"), say("sendiri.step3", { min: "1", max: facts.limits.km }), say("sendiri.step4")]} />
      </div>
      <div className={css.block}>
        <h3 className={css.subhead}>{say("sendiri.exampleTitle")}</h3>
        <ul className={css.calcs}>
          <CalcRow row={rows.sendiri} name={say("sendiri.exampleLine", { from: example.own.from, oneWay: example.own.oneWay })} line={calc(rows.sendiri, "sendiri.calc")} />
        </ul>
      </div>
      <p className={css.small}>{say("sendiri.note")}</p>
      <div className={css.callout}>
        <h3>{say("sendiri.backTitle")}</h3>
        <p>{say("sendiri.back")}</p>
      </div>
    </>;

    case "detail": {
      const sample = carbonCatalog(lang).filter(row => (["kereta", "mobil", "makan", "listrik"] as CatalogKey[]).includes(row.key));
      return <>
        <ul className={css.points}>
          <Point icon={Route}><strong>{say("detail.allTitle")}</strong> {say("detail.all")}</Point>
          <Point icon={Calculator}><strong>{say("detail.catTitle")}</strong> {say("detail.cat", { n: facts.catalogSize })}</Point>
        </ul>
        <div className={css.block}>
          <h3 className={css.subhead}>{say("detail.sample", { n: facts.catalogSize })}</h3>
          <div className={css.calcs}>
            <ul className={karbon.catalog}>
              {sample.map(row => {
                const Icon = CATALOG_ICON[row.key] ?? Calculator;
                return <li key={row.key} className={karbon.catRow}>
                  <span className={karbon.catIcon}><Icon aria-hidden /></span>
                  <span className={karbon.catText}><span className={karbon.catName}>{row.name}</span><span className={karbon.catUnit}>{row.unit}</span></span>
                  <span className={karbon.catValue}>{row.value}</span>
                </li>;
              })}
            </ul>
          </div>
        </div>
        <p className={karbon.catNote}><Pill tone="warning">{words.check}</Pill><span>{say("detail.check")}</span></p>
      </>;
    }

    case "langkah": return <>
      <p className={css.text}>{say("langkah.lead")}</p>
      <ul className={css.points}>
        <Point icon={CupSoda}><strong>{say("langkah.tumblerTitle")}</strong> {say("langkah.tumbler", { factor: facts.factor.botol, n: rows.botol.vars.n, kg: rows.botol.kgText })}</Point>
        <Point icon={Utensils}><strong>{say("langkah.makanTitle")}</strong> {say("langkah.makan", { factor: facts.factor.makan })}</Point>
        <Point icon={BedDouble}><strong>{say("langkah.hotelTitle")}</strong> {say("langkah.hotel", { grid: facts.grid })}</Point>
        <Point icon={TrainFront}><strong>{say("langkah.rombonganTitle")}</strong> {say("langkah.rombongan", { train: facts.factor.kereta, car: facts.factor.mobil })}</Point>
      </ul>
    </>;

    case "tanya": return <>
      <p className={css.text}>{say("tanya.lead")}</p>
      <Reveals items={FAQ_KEYS.map(key => ({ id: key, q: say(`tanya.${key}.q`), a: say(`tanya.${key}.a`) }))} />
    </>;

    case "cek": return <>
      <p className={css.text}>{say("cek.lead")}</p>
      <Reveals hint={say("cek.tap")} items={QUIZ_KEYS.map(key => ({ id: key, q: say(`cek.${key}.q`), a: say(`cek.${key}.a`) }))} />
      <p className={css.text}>{say("cek.done")}</p>
      <Button variant="secondary" icon={<Lightbulb />} onClick={onTour}>{t("karbonGuide.tourAgain")}</Button>
    </>;
  }
}

function Point({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return <li className={css.point}><span className={css.pointIcon}><Icon aria-hidden /></span><span>{children}</span></li>;
}

function Steps({ items }: { items: string[] }) {
  return <ol className={css.steps} role="list">{items.map((item, index) => <li key={index}><span>{item}</span></li>)}</ol>;
}

/** One calculation: what it is, its line ("5 botol × 0,1 kg") and the kilograms it adds; locked ones say where they come from. */
function CalcRow({ row, name, line, sub, lock }: { row: TrainingRow; name: string; line: string; sub?: string; lock?: string }) {
  const Icon = ROW_ICON[row.key];
  return <li className={css.calc}>
    <span className={css.calcIcon}><Icon aria-hidden /></span>
    <span className={css.calcText}>
      <span className={css.calcName}>{name}{lock && <span className={css.lock}><Lock aria-hidden />{lock}</span>}</span>
      <span className={css.calcLine}>{line}</span>
      {sub && <span className={css.calcLine}>{sub}</span>}
    </span>
    <span className={css.calcKg}>{row.kgText}</span>
  </li>;
}

/** Tap a question to open its answer (a button with aria-expanded; the answer is in the page, only hidden). */
function Reveals({ items, hint }: { items: { id: string; q: string; a: string }[]; hint?: string }) {
  const base = useId();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return <ul className={css.reveals}>
    {items.map(item => {
      const shown = !!open[item.id];
      return <li key={item.id} className={css.reveal}>
        <button type="button" className={css.revealRow} aria-expanded={shown} aria-controls={`${base}-${item.id}`} onClick={() => setOpen({ ...open, [item.id]: !shown })}>
          <span className={css.revealText}><span className={css.revealQ}>{item.q}</span>{hint && !shown && <span className={css.revealHint}>{hint}</span>}</span>
          <ChevronDown aria-hidden className={css.revealChevron} data-open={shown || undefined} />
        </button>
        <p id={`${base}-${item.id}`} className={css.revealA} hidden={!shown}>{item.a}</p>
      </li>;
    })}
  </ul>;
}
