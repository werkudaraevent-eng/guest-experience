"use client";

import { useRef, useState } from "react";
import { Check, CircleCheck, Clock, MapPin, ZoomIn } from "lucide-react";
import { ScreenContent } from "@/components/main-wam/shell";
import { ActionBar, Banner, Button, Pill } from "@/components/main-wam/ui";
import { cx } from "@/components/main-wam/ui/Pressable";
import { ZoomView, type ZoomImage } from "./ZoomView";
import css from "./meals.module.css";

/*
 * Vote menu makan (owner, 28 Dec 2026): every meal to choose on one page. A meal has its place and time and
 * one or two groups of options, one pick each; a dish with a photo can be enlarged. One button saves them all. DRAFT for the owner to look at: not wired to the server yet.
 */

export type MealOption = { id: string; label: string; detail?: string; image?: string };
export type MealGroup = { id: string; label?: string; options: MealOption[] };
export type Meal = { id: string; title: string; place: string; when: string; note?: string; groups: MealGroup[] };
type Picks = Record<string, string>;

const same = (a: Picks, b: Picks, groups: readonly MealGroup[]) => groups.every(group => a[group.id] === b[group.id]);

export function MealsScreen({ meals, closes, initial = {}, onSave }: { meals: Meal[]; closes: string; initial?: Picks; onSave: (picks: Picks) => Promise<void> }) {
  const [picks, setPicks] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [missing, setMissing] = useState(false);
  const [zoom, setZoom] = useState<ZoomImage | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const groups = meals.flatMap(meal => meal.groups);
  const left = groups.filter(group => !picks[group.id]);
  const dirty = !same(picks, saved, groups);
  const done = !dirty && left.length === 0;

  async function save() {
    if (saving) return;
    if (left.length) {
      setMissing(true);
      document.getElementById(`mw-makan-${left[0].id}`)?.scrollIntoView({ block: "center" });
      return;
    }
    setSaving(true);
    try { await onSave(picks); setSaved(picks); setMissing(false); top.current?.scrollIntoView({ block: "end" }); } finally { setSaving(false); }
  }

  return <>
    <div ref={top} />
    <ScreenContent>
      <div className={css.intro}>
        {done
          ? <Banner tone="success">{`Pilihanmu tersimpan. Bisa diubah sampai ${closes}.`}</Banner>
          : <p className={css.text}>Pilih menu untuk tiga waktu makan, lalu simpan sekali di bawah. Bisa diubah sampai pilihan ditutup.</p>}
        <div><Pill icon={<Clock />}>{`Tutup ${closes}`}</Pill></div>
      </div>

      {meals.map(meal => <section key={meal.id} className={css.meal} aria-labelledby={`mw-makan-${meal.id}-judul`}>
        <div className={css.head}>
          <h2 id={`mw-makan-${meal.id}-judul`} className={css.title}>{meal.title}</h2>
          <p className={css.fact}><MapPin aria-hidden />{meal.place}</p>
          <p className={css.fact}><Clock aria-hidden />{meal.when}</p>
        </div>

        {meal.note && <p className={css.text}>{meal.note}</p>}

        {meal.groups.map(group => {
          const tiles = group.options.length === 2 && group.options.every(option => option.image);
          const open = missing && !picks[group.id];
          return <div key={group.id} id={`mw-makan-${group.id}`} className={css.group}>
            <div className={css.groupHead}>
              <h3 className={css.groupTitle}>{group.label ? `${group.label}, pilih satu` : "Pilih satu"}</h3>
              {picks[group.id] && saved[group.id] === picks[group.id] && <span className={css.savedMark}><CircleCheck aria-hidden />Tersimpan</span>}
            </div>
            {open && <p className={css.missing} role="alert">Belum dipilih.</p>}
            <div role="radiogroup" aria-label={[meal.title, group.label].filter(Boolean).join(", ")} className={cx(tiles ? css.tiles : css.rows, open && css.open)}>
              {group.options.map(option => {
                const picture = option.image ? { src: option.image, alt: option.label, width: 390, height: 390 } : null;
                return <div key={option.id} className={tiles ? css.tile : css.row}>
                  {picture && <button type="button" className={css.photo} onClick={() => setZoom(picture)} aria-label={`Perbesar foto ${option.label}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a small static file */}
                    <img src={picture.src} alt="" width={240} height={240} loading="lazy" decoding="async" />
                    <span className={css.photoZoom}><ZoomIn aria-hidden /></span>
                  </button>}
                  <label className={css.pick}>
                    <input type="radio" name={`mw-makan-${group.id}`} checked={picks[group.id] === option.id} onChange={() => setPicks(current => ({ ...current, [group.id]: option.id }))} />
                    <span className={css.pickText}>
                      <span className={css.pickTitle}>{option.label}</span>
                      {option.detail && <span className={css.pickSub}>{option.detail}</span>}
                    </span>
                    <span className={css.mark} aria-hidden><Check /></span>
                  </label>
                </div>;
              })}
            </div>
          </div>;
        })}
      </section>)}
    </ScreenContent>

    {!done && <ActionBar note={left.length ? `${groups.length - left.length} dari ${groups.length} sudah dipilih` : "Semua sudah dipilih. Simpan supaya tercatat."}>
      <Button block onClick={save} loading={saving} loadingLabel="Menyimpan…">Simpan pilihan</Button>
    </ActionBar>}
    <ZoomView image={zoom} onClose={() => setZoom(null)} />
  </>;
}
