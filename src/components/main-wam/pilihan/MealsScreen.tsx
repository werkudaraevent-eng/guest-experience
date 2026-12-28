"use client";

import { useRef, useState } from "react";
import { CalendarClock, Check, CircleCheck, Clock, Coffee, CupSoda, MapPin, Snowflake, ZoomIn } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { ActionBar, Banner, Button } from "@/components/main-wam/ui";
import { cx } from "@/components/main-wam/ui/Pressable";
import { ZoomView, type ZoomImage } from "./ZoomView";
import css from "./meals.module.css";

/*
 * Vote menu makan (owner, 28 Dec 2026): every meal to choose on one page, one day at a time. The days stand on top with
 * their state; a day has its place and time and one or more groups, one pick each. "Simpan dan lanjut" saves that day, so
 * nothing is lost when someone stops halfway; when every day is saved the page shows what was chosen.
 * DRAFT for the owner to look at: not wired to the server yet.
 */

/** `full`: the whole name where the tile's short one would not say enough (the photo, what was chosen). */
export type MealOption = { id: string; label: string; full?: string; detail?: string; image?: string; icon?: "panas" | "dingin" };
export type MealGroup = { id: string; label: string; options: MealOption[] };
export type Meal = { id: string; day: string; date: string; title: string; place: string; when: string; notice?: string; groups: MealGroup[] };
type Picks = Record<string, string>;

const ICONS = { panas: Coffee, dingin: Snowflake } as const;
const fullName = (option: MealOption) => [option.full ?? option.label, option.detail].filter(Boolean).join(" ");
const complete = (meal: Meal, picks: Picks) => meal.groups.every(group => picks[group.id]);
const kept = (meal: Meal, picks: Picks, saved: Picks) => meal.groups.every(group => picks[group.id] && picks[group.id] === saved[group.id]);

export function MealsScreen({ meals, closes, initial = {}, onSave }: { meals: Meal[]; closes: string; initial?: Picks; onSave: (picks: Picks) => Promise<void> }) {
  const [picks, setPicks] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [current, setCurrent] = useState(() => (meals.find(meal => !complete(meal, initial)) ?? meals[0]).id);
  const [summary, setSummary] = useState(() => meals.every(meal => complete(meal, initial)));
  const [saving, setSaving] = useState(false);
  const [missing, setMissing] = useState(false);
  const [zoom, setZoom] = useState<ZoomImage | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const meal = meals.find(entry => entry.id === current) ?? meals[0];
  const left = meal.groups.filter(group => !picks[group.id]);
  const next = [...meals.slice(meals.indexOf(meal) + 1), ...meals.slice(0, meals.indexOf(meal))].find(entry => !kept(entry, picks, saved));
  const count = meals.filter(entry => kept(entry, picks, saved)).length;

  function open(id: string) {
    setCurrent(id); setMissing(false); setSummary(false);
    top.current?.scrollIntoView({ block: "end" });
  }

  async function save() {
    if (saving) return;
    if (left.length) {
      setMissing(true);
      document.getElementById(`mw-makan-${left[0].id}`)?.scrollIntoView({ block: "center" });
      return;
    }
    const mine = Object.fromEntries(meal.groups.map(group => [group.id, picks[group.id]]));
    setSaving(true);
    try {
      await onSave(mine);
      setSaved(before => ({ ...before, ...mine }));
      if (next) open(next.id);
      else { setSummary(true); top.current?.scrollIntoView({ block: "end" }); }
    } finally { setSaving(false); }
  }

  if (summary) return <>
    <div ref={top} />
    <ScreenContent>
      <Banner tone="success" title="Pilihanmu tersimpan">{`Masih bisa diubah sampai ${closes}.`}</Banner>
      {meals.map(entry => {
        const chosen = entry.groups.map(group => group.options.find(option => option.id === saved[group.id])).filter(option => !!option);
        const picture = chosen.find(option => option.image)?.image;
        return <section key={entry.id} className={css.receipt} aria-label={entry.title}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static file */}
          {picture && <img src={picture} alt="" width={72} height={72} className={css.receiptPhoto} />}
          <div className={css.receiptText}>
            <p className={css.receiptMeal}>{entry.title}</p>
            <p className={css.receiptPick}>{chosen[0] && fullName(chosen[0])}</p>
            <p className={css.receiptMore}>{chosen.slice(1).map(fullName).join(", ")}</p>
          </div>
          <Button variant="secondary" onClick={() => open(entry.id)} aria-label={`Ubah ${entry.title}`}>Ubah</Button>
        </section>;
      })}
    </ScreenContent>
  </>;

  return <>
    <div ref={top} />
    <nav className={css.days} aria-label="Waktu makan">
      {meals.map(entry => {
        const ok = kept(entry, picks, saved);
        return <button key={entry.id} type="button" className={css.day} aria-current={entry.id === meal.id ? "step" : undefined} onClick={() => open(entry.id)}>
          <span className={css.dayName}>{entry.day}{ok && <CircleCheck aria-hidden />}</span>
          <span className={css.dayDate}>{entry.date}</span>
          {ok && <span className={css.sr}>, tersimpan</span>}
        </button>;
      })}
    </nav>
    <ScreenContent>
      <section className={css.meal} aria-labelledby="mw-makan-judul">
        <div className={css.head}>
          <h2 id="mw-makan-judul" className={css.title}>{meal.title}</h2>
          <p className={css.fact}><MapPin aria-hidden />{meal.place}</p>
          <p className={css.fact}><Clock aria-hidden />{meal.when}</p>
          <p className={css.fact}><CalendarClock aria-hidden />{`Pilih sampai ${closes}`}</p>
        </div>
        {meal.notice && <Banner icon={CupSoda}>{meal.notice}</Banner>}

        {meal.groups.map(group => {
          const empty = missing && !picks[group.id];
          return <div key={group.id} id={`mw-makan-${group.id}`} className={css.group}>
            <h3 className={css.groupTitle}>{group.label}{empty && <span className={css.missing} role="alert">Belum dipilih</span>}</h3>
            <div role="radiogroup" aria-label={`${meal.title}, ${group.label}`} className={cx(css.tiles, empty && css.empty)}>
              {group.options.map(option => {
                const Icon = option.icon && ICONS[option.icon];
                const name = fullName(option);
                return <div key={option.id} className={cx(css.tile, option.image && css.withPhoto)}>
                  <label className={css.pick}>
                    <input type="radio" name={`mw-makan-${group.id}`} checked={picks[group.id] === option.id} onChange={() => setPicks(before => ({ ...before, [group.id]: option.id }))} />
                    {/* eslint-disable-next-line @next/next/no-img-element -- a small static file */}
                    {option.image && <img src={option.image} alt="" width={240} height={180} decoding="async" className={css.photo} />}
                    <span className={css.words}>
                      {Icon && <Icon aria-hidden className={css.icon} />}
                      <span className={css.name}>{option.label}{option.detail && <span className={css.detail}>{option.detail}</span>}</span>
                      <span className={css.mark} aria-hidden><Check /></span>
                    </span>
                  </label>
                  {option.image && <button type="button" className={css.zoom} onClick={() => setZoom({ src: option.image!, alt: name, width: 390, height: 390 })} aria-label={`Perbesar foto ${name}`}>
                    <span><ZoomIn aria-hidden /></span>
                  </button>}
                </div>;
              })}
            </div>
          </div>;
        })}
      </section>
    </ScreenContent>

    <ActionBar note={left.length ? `Belum dipilih: ${left.map(group => group.label).join(", ")}` : `${count} dari ${meals.length} hari tersimpan`}>
      <Button block onClick={save} loading={saving} loadingLabel="Menyimpan…">{next ? `Simpan, lanjut ke ${next.day}` : "Simpan pilihan"}</Button>
    </ActionBar>
    <ZoomView image={zoom} onClose={() => setZoom(null)} />
  </>;
}
