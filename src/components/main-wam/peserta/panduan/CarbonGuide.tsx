"use client";

import { Fragment, useId, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BedDouble, Bike, Bus, Car, ChevronDown, CupSoda, Droplet, Flame, Laptop, Lightbulb, Smartphone, TrainFront, Trash2, Utensils, Zap, type LucideIcon } from "lucide-react";
import type { MessageKey, Vars } from "@/lib/main-wam/i18n";
import { carbonCatalog, type CatalogKey } from "@/lib/main-wam/peserta/carbon";
import { FAQ_KEYS, trainingExample } from "@/lib/main-wam/peserta/carbon-training";
import { CARBON_REFERENCES } from "@/lib/pra-wam/carbon";
import { mainWamPath } from "@/lib/routes";
import { useLang, useT } from "@/components/main-wam/i18n";
import { ScreenContent } from "@/components/main-wam/shell";
import { Button, List, Pill, TextLink } from "@/components/main-wam/ui";
import { SourceIcon } from "../karbon/SourceIcon";
import { requestTour } from "../karbon/tour-state";
import karbon from "../karbon/karbon.module.css";
import css from "./carbon-guide.module.css";

const CATALOG_ICON: Record<CatalogKey, LucideIcon> = {
  kereta: TrainFront, bus: Bus, mobil: Car, motor: Bike, makan: Utensils, botol: CupSoda, hotel: BedDouble, laptop: Laptop, hp: Smartphone, listrik: Zap, air: Droplet, lpg: Flame, sampah: Trash2,
};

/**
 * Panduan Jejak karbon (KONTRAK 44; one page since 26 Dec 2026, as Panduan misi): what a footprint is, how to fill it in, how
 * the number is counted, small steps, common questions and Katalog emisi (both fold open). Everything that explains is
 * here, so the Jejak karbon screen only shows and takes numbers. Every number is the worked example's own (carbon-training.ts, computed with
 * the calculator's functions), every button name is the screen's own word (peserta.carbon.form.*).
 */
export function CarbonGuideScreen() {
  const t = useT();
  const { lang } = useLang();
  const router = useRouter();
  const example = useMemo(() => trainingExample(lang), [lang]);
  const { rows, facts } = example;
  const words = {
    trip: t("peserta.carbon.form.trip"), room: t("peserta.carbon.form.room"), meals: t("peserta.carbon.form.meals"),
    bottles: t("peserta.carbon.form.bottles"), laptop: t("peserta.carbon.form.laptop"), phone: t("peserta.carbon.form.phone"),
    save: t("peserta.carbon.form.save"), own: t("peserta.carbon.form.ownTitle"), group: t("peserta.carbon.form.group"), other: t("peserta.carbon.form.mode.lainnya"),
  };
  const say = (key: string, vars?: Vars) => t(`karbonGuide.${key}` as MessageKey, { ...words, ...vars });
  const showOnScreen = () => { requestTour(); router.push(mainWamPath.carbon()); };

  const sums = [
    { icon: <SourceIcon of="hotel" />, name: words.room, row: rows.kamar, line: "hitung.kamar" },
    { icon: <SourceIcon of="perjalanan" />, name: words.trip, row: rows.perjalanan, line: "hitung.perjalanan" },
    { icon: <SourceIcon of="makan" />, name: words.meals, row: rows.makan, line: "hitung.makan" },
    { icon: <SourceIcon of="perangkat" />, name: words.laptop, row: rows.laptop, line: "hitung.laptop" },
    { icon: <SourceIcon of="makan" icon={CupSoda} />, name: words.bottles, row: rows.botol, line: "hitung.botol" },
    { icon: <SourceIcon of="perangkat" icon={Smartphone} />, name: words.phone, row: rows.hp, line: "hitung.hp" },
  ];
  const habits: { key: string; icon: ReactNode; vars?: Vars }[] = [
    { key: "tumbler", icon: <SourceIcon of="makan" icon={CupSoda} />, vars: { factor: facts.factor.botol } },
    { key: "makan", icon: <SourceIcon of="makan" />, vars: { factor: facts.factor.makan } },
    { key: "hotel", icon: <SourceIcon of="hotel" icon={Lightbulb} /> },
    { key: "rombongan", icon: <SourceIcon of="perjalanan" />, vars: { train: facts.factor.kereta, car: facts.factor.mobil } },
  ];

  return <ScreenContent className={css.page}>
    <Part title={say("apa.title")}><p className={css.text}>{say("apa.text")}</p></Part>

    <Part title={say("isi.title")}>
      <ol className={css.steps}>
        {(["angka", "sendiri", "simpan", "panitia"] as const).map(key => <li key={key}><b>{say(`isi.${key}.title`)}</b><span>{say(`isi.${key}.text`)}</span></li>)}
      </ol>
      <div className={css.actions}>
        <Button variant="secondary" onClick={showOnScreen}>{say("tourShow")}</Button>
        <TextLink href={mainWamPath.help} chevron>{say("isi.help")}</TextLink>
      </div>
    </Part>

    <Part title={say("hitung.title")}>
      <p className={css.text}>{say("hitung.text")}</p>
      <dl className={css.sums}>
        {sums.map(sum => <div key={sum.row.key}><dt>{sum.icon}<span>{sum.name}<small>{say(sum.line, sum.row.vars)}</small></span></dt><dd>{sum.row.kgText}</dd></div>)}
        <div className={css.sumTotal}><dt>{say("hitung.total")}</dt><dd>{example.total.value} kg</dd></div>
      </dl>
      <p className={css.note}><b>{words.own}.</b> {say("hitung.sendiri", { ...rows.sendiri.vars, kg: rows.sendiri.kgText })}</p>
    </Part>

    <Part title={say("langkah.title")}>
      <ul className={css.habits}>
        {habits.map(habit => <li key={habit.key}>{habit.icon}<div><b>{say(`langkah.${habit.key}Title`)}</b><p>{say(`langkah.${habit.key}`, habit.vars)}</p></div></li>)}
      </ul>
    </Part>

    <Part title={say("tanya.title")}>
      <List inset={16}>{FAQ_KEYS.map(key => <Fold key={key} title={say(`tanya.${key}.q`)}><p>{say(`tanya.${key}.a`)}</p></Fold>)}</List>
    </Part>

    <Part title={t("peserta.carbon.cat.title")}>
      <List inset={16}>
        <Fold title={say("katalog.open", { n: facts.catalogSize })}>
          <p>{t("peserta.carbon.cat.data")}</p>
          <ul className={karbon.catalog} aria-label={t("peserta.carbon.cat.factors")}>
            {carbonCatalog(lang).map(row => {
              const Icon = CATALOG_ICON[row.key];
              return <li key={row.key} className={karbon.catRow}>
                <span className={karbon.catIcon}><Icon aria-hidden /></span>
                <span className={karbon.catText}><span className={karbon.catName}>{row.name}</span><span className={karbon.catUnit}>{row.unit}</span></span>
                <span className={karbon.catValue}>{row.value}</span>
              </li>;
            })}
          </ul>
          <p className={karbon.refs}>{t("peserta.carbon.cat.refs")}: {CARBON_REFERENCES.map((ref, index) => <Fragment key={ref.url}>
            {index > 0 && ", "}<a href={ref.url} target="_blank" rel="noopener noreferrer" title={ref.title}>{ref.short}</a>
          </Fragment>)}</p>
        </Fold>
      </List>
      <p className={karbon.catNote}><Pill tone="warning">{t("peserta.carbon.cat.check")}</Pill><span>{t("peserta.carbon.cat.note")}</span></p>
    </Part>
  </ScreenContent>;
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return <section className={css.part} aria-labelledby={id}><h2 id={id} className={css.title}>{title}</h2>{children}</section>;
}

/** A row that folds open (a button with aria-expanded; the content is in the page, only hidden). */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return <div>
    <button type="button" className={css.foldRow} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <span>{title}</span><ChevronDown aria-hidden className={css.chevron} data-open={open || undefined} />
    </button>
    <div id={id} className={css.foldBody} hidden={!open}>{children}</div>
  </div>;
}
