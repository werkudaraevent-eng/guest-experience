"use client";

import { Plus, Trash2 } from "lucide-react";
import { criteriaProblem, CRITERION_LABEL_MAX, evenWeights, weightTotal, type Criterion } from "@/lib/main-wam/penilaian";
import base from "./game-admin.module.css";
import css from "./penilaian-editor.module.css";

/*
 * How a vote is judged, shared by the Vote and Karaoke tabs: what is judged with its percentages, and
 * the share of the BOD jury against the participants. Percentages always show what is missing to 100.
 */

const whole = (value: string, max = 100) => Math.min(max, Math.max(0, Math.round(Number(value) || 0)));

export function Choice<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { value: T; title: string; text: string }[]; onChange: (value: T) => void;
}) {
  return (
    <fieldset className={css.choices}>
      <legend className={css.legend}>{label}</legend>
      {options.map(option => (
        <label key={option.value} className={`${css.choice} ${value === option.value ? css.choiceOn : ""}`}>
          <input type="radio" name={label} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
          <span><b>{option.title}</b><span>{option.text}</span></span>
        </label>
      ))}
    </fieldset>
  );
}

/** The BOD jury against the participants, as two linked percentages. */
export function SidesFields({ bodWeight, onChange }: { bodWeight: number; onChange: (value: number) => void }) {
  return (
    <div className={css.sides}>
      <label className={base.field}>Juri BOD (%)
        <input type="number" inputMode="numeric" className={base.input} min={0} max={100} value={bodWeight} onChange={e => onChange(whole(e.target.value))} />
      </label>
      <label className={base.field}>Peserta (%)
        <input type="number" inputMode="numeric" className={base.input} min={0} max={100} value={100 - bodWeight} onChange={e => onChange(100 - whole(e.target.value))} />
      </label>
      <p className={base.subText}>
        {bodWeight === 100 ? "Hanya juri BOD yang nilainya dihitung." : bodWeight === 0 ? "Hanya nilai peserta yang dihitung." : "Rata-rata juri dan rata-rata peserta digabung memakai persen ini."}
      </p>
    </div>
  );
}

/** What is judged: names, order, and an even or a chosen share. */
export function CriteriaFields<T extends Criterion>({ list, even, min = 0, canAdd, newId, onChange }: {
  list: T[]; even: boolean; min?: number; canAdd: boolean; newId: () => T["id"]; onChange: (next: { list: T[]; even: boolean }) => void;
}) {
  const problem = criteriaProblem({ list, even });
  const total = weightTotal(list);
  const add = () => {
    onChange({ even, list: [...list, { id: newId(), label: "", weight: even ? 0 : Math.max(0, 100 - total) } as T] });
  };
  const share = (next: boolean) => {
    const weights = evenWeights(list.length);
    onChange({ even: next, list: !next && total !== 100 ? list.map((item, i) => ({ ...item, weight: weights[i] })) : list });
  };
  return (
    <div className={css.criteria}>
      {list.length > 0 && (
        <ul className={css.rows}>
          {list.map((item, i) => (
            <li key={item.id} className={css.row}>
              <input className={base.input} maxLength={CRITERION_LABEL_MAX} placeholder="Nama kriteria" aria-label={`Kriteria ${i + 1}`} value={item.label}
                onChange={e => onChange({ even, list: list.map(other => (other.id === item.id ? { ...other, label: e.target.value } : other)) })} />
              {!even && (
                <span className={css.percent}>
                  <input type="number" inputMode="numeric" className={base.input} min={0} max={100} aria-label={`Persen ${item.label || `kriteria ${i + 1}`}`} value={item.weight}
                    onChange={e => onChange({ even, list: list.map(other => (other.id === item.id ? { ...other, weight: whole(e.target.value) } : other)) })} /> %
                </span>
              )}
              <button type="button" className={base.dangerBtn} disabled={list.length <= min} aria-label={`Hapus kriteria ${item.label || i + 1}`} onClick={() => onChange({ even, list: list.filter(other => other.id !== item.id) })}>
                <Trash2 size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={css.foot}>
        {canAdd && <button type="button" className={base.secondaryBtn} onClick={add}><Plus size={14} aria-hidden /> Tambah kriteria</button>}
        {list.length > 1 && (
          <label className={base.checkRow}><input type="checkbox" checked={!even} onChange={e => share(!e.target.checked)} /> Atur persen tiap kriteria</label>
        )}
        {list.length > 1 && !even && <span className={total === 100 ? css.totalOk : css.totalBad}>Jumlah {total}%</span>}
      </div>
      {problem && <p className={css.problem} role="alert">{problem}</p>}
    </div>
  );
}
