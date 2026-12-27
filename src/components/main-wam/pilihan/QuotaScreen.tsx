"use client";

import { useId, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Minus, Pencil, Plus } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { ScreenContent } from "@/components/main-wam/shell";
import { ActionBar, Banner, Button, Card, IconButton, SwitchRow, useToast } from "@/components/main-wam/ui";
import { clock } from "@/lib/main-wam/panitia/format";
import { CHOICE_EDIT_MAX_DAYS, CHOICE_OPTIONS_MAX, CHOICE_STOCK_MAX, choiceEditSchema, closesAtProblem, stockBalance, type ChoiceResult } from "@/lib/main-wam/pilihan";
import { wibDate } from "@/lib/main-wam/rundown";
import { mainWamApi, mainWamPath } from "@/lib/routes";
import { errorText, panitiaRequest } from "../panitia/api";
import { closesInstant, ClosesField, nextKey, OptionSheet, type DraftOption } from "../panitia/ChoiceFields";
import css from "./pilihan.module.css";

/*
 * Atur kuota (panitia): how many people may choose in all (the number of peserta unless changed), the
 * places of each option with − and + or typed, and the closing time, kept in a draft until Simpan. The
 * line under the total says how the places add up. An option someone chose keeps at least their places
 * and cannot be removed; the server checks both again under its lock.
 */

type Draft = { total: number | null; options: DraftOption[]; day: string; time: string };
type Errors = { total?: string; options?: string; closes?: string; rows?: Record<string, string> };

/** A number between − and +, also typed. While it is being typed it may be empty; leaving it puts the last number back. */
function Stepper({ label, unit, value, min, onChange, invalid, describedBy }: { label: string; unit: string; value: number; min: number; onChange: (value: number) => void; invalid?: boolean; describedBy?: string }) {
  const [text, setText] = useState<string | null>(null);
  const step = (next: number) => { setText(null); onChange(Math.min(CHOICE_STOCK_MAX, Math.max(min, next))); };
  return <div className={css.stepper} role="group" aria-label={label}>
    <IconButton icon={<Minus />} label={`Kurangi ${unit}`} variant="tonal" disabled={value <= min} onClick={() => step(value - 1)} />
    <input className={css.stepperInput} inputMode="numeric" autoComplete="off" aria-label={label} aria-invalid={invalid || undefined} aria-describedby={describedBy} value={text ?? String(value)}
      onFocus={event => event.target.select()} onBlur={() => setText(null)}
      onChange={event => {
        const digits = event.target.value.replace(/\D/g, "").slice(0, 3);
        setText(digits);
        if (Number(digits) >= 1) onChange(Number(digits));
      }} />
    <IconButton icon={<Plus />} label={`Tambah ${unit}`} variant="tonal" disabled={value >= CHOICE_STOCK_MAX} onClick={() => step(value + 1)} />
  </div>;
}

const ErrorLine = ({ id, children }: { id?: string; children?: ReactNode }) => children ? <p id={id} className={css.quotaError} role="alert"><CircleAlert aria-hidden />{children}</p> : null;

/** "Kuota terbagi 50 dari 58 …", or nothing when an option has no limit or people may pick several. */
function balanceLine(draft: Draft, many: boolean): { text: string; short: boolean } | null {
  const { given, left } = stockBalance(draft.total, draft.options);
  if (many || left === null || draft.total === null) return null;
  if (left > 0) return { text: `Kuota terbagi ${given} dari ${draft.total}. Masih ${left} orang yang belum kebagian tempat.`, short: true };
  if (left < 0) return { text: `Kuota terbagi ${given} untuk ${draft.total} orang, lebih ${-left} tempat.`, short: false };
  return { text: `Kuota terbagi pas, ${given} dari ${draft.total}.`, short: false };
}

export function QuotaScreen({ result, now: nowIso }: { result: ChoiceResult; now: string }) {
  const t = useT();
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const now = new Date(nowIso);
  const many = result.mode === "beberapa";
  const [draft, setDraft] = useState<Draft>(() => ({
    total: result.total,
    options: result.options.map(({ id: key, label, detail, stock }) => ({ key, label, detail, stock })),
    day: wibDate(result.closesAt), time: clock(result.closesAt),
  }));
  const [errors, setErrors] = useState<Errors>({});
  const [editing, setEditing] = useState<{ key: string | null } | null>(null);
  const [saving, setSaving] = useState(false);

  const takenOf = (key: string) => result.options.find(option => option.id === key)?.taken ?? 0;
  const editingOption = editing?.key ? draft.options.find(option => option.key === editing.key) ?? null : null;
  const change = (next: Partial<Draft>) => { setErrors({}); setDraft(current => ({ ...current, ...next })); };
  const setStock = (key: string, stock: number) => change({ options: draft.options.map(option => option.key === key ? { ...option, stock } : option) });
  const balance = balanceLine(draft, many);

  function check() {
    const found: Errors = {};
    const rows: Record<string, string> = {};
    const closesAt = closesInstant(draft);
    if (!closesAt) found.closes = t("announce.untilError");
    else if (Date.parse(closesAt) !== Date.parse(result.closesAt)) found.closes = closesAtProblem(closesAt, now, CHOICE_EDIT_MAX_DAYS) ?? undefined;
    if (draft.total !== null && draft.total < result.answered) found.total = `Sudah ${result.answered} orang memilih, jadi totalnya paling sedikit ${result.answered}.`;
    for (const option of draft.options) {
      const taken = takenOf(option.key);
      if (option.stock !== null && option.stock < taken) rows[option.key] = `Sudah dipilih ${taken} orang, jadi kuotanya paling sedikit ${taken}.`;
    }
    const known = new Set(result.options.map(option => option.id));
    const parsed = choiceEditSchema.safeParse({ total: draft.total, closesAt: closesAt ?? result.closesAt, options: draft.options.map(({ key, label, detail, stock }) => ({ id: known.has(key) ? key : null, label, detail, stock })) });
    if (!parsed.success) for (const issue of parsed.error.issues) {
      const [first, index] = issue.path;
      const key = first === "options" && typeof index === "number" ? draft.options[index]?.key : undefined;
      if (key) rows[key] ??= issue.message;
      else if (first === "total") found.total ??= issue.message;
      else if (first === "closesAt") found.closes ??= issue.message;
      else found.options ??= issue.message;
    }
    if (Object.keys(rows).length) found.rows = rows;
    const failed = !!(found.total || found.closes || found.options || found.rows);
    return { input: !failed && parsed.success ? parsed.data : null, errors: found };
  }

  async function save() {
    if (saving) return;
    const { input, errors: found } = check();
    setErrors(found);
    if (!input) return;
    setSaving(true);
    try {
      await panitiaRequest(mainWamApi.choiceManage(result.id), { method: "PUT", json: input });
      toast.show({ text: "Kuota tersimpan", tone: "success" });
      router.replace(mainWamPath.choiceManage(result.id));
      router.refresh();
    } catch (error) {
      toast.show({ text: errorText(error), tone: "error" });
      setSaving(false);
    }
  }

  return <>
    <ScreenContent>
      <h2 className={css.title}>{result.title}</h2>
      <Card as="section" aria-labelledby={`${id}-total`}>
        <div className={css.home}>
          <SwitchRow title="Batasi total peserta" sub={draft.total === null ? "Tanpa total. Yang membatasi hanya kuota tiap pilihan." : `Jumlah peserta sekarang ${result.reached} orang.`} checked={draft.total !== null}
            onChange={next => change({ total: next ? Math.max(result.reached, result.answered, 1) : null })} />
          {draft.total !== null && <div className={css.quotaRow}>
            <span id={`${id}-total`} className={css.quotaText}><span className={css.optionTitle}>Total tempat</span></span>
            <Stepper label="Total tempat" unit="total" value={draft.total} min={Math.max(1, result.answered)} onChange={total => change({ total })} invalid={!!errors.total} describedBy={errors.total ? `${id}-total-galat` : undefined} />
          </div>}
          <ErrorLine id={`${id}-total-galat`}>{errors.total}</ErrorLine>
        </div>
      </Card>

      {balance && (balance.short ? <Banner tone="warning">{balance.text}</Banner> : <p className={css.text} role="status">{balance.text}</p>)}

      <section className={css.quotaList} aria-label="Kuota tiap pilihan">
        {draft.options.map(option => {
          const taken = takenOf(option.key);
          const error = errors.rows?.[option.key];
          const about = [option.detail, taken > 0 ? `${taken} orang memilih` : "", option.stock === null ? "Tanpa batas" : ""].filter(Boolean).join(" · ");
          return <div key={option.key} className={css.quotaItem}>
            <div className={css.quotaRow}>
              <button type="button" className={css.quotaName} aria-label={`Ubah ${option.label}`} onClick={() => setEditing({ key: option.key })}>
                <span className={css.optionTitle}>{option.label}<Pencil aria-hidden /></span>
                {about && <span className={css.optionSub}>{about}</span>}
              </button>
              {option.stock !== null && <Stepper label={`Kuota ${option.label}`} unit={option.label} value={option.stock} min={Math.max(1, taken)} onChange={stock => setStock(option.key, stock)} invalid={!!error} describedBy={error ? `${id}-${option.key}` : undefined} />}
            </div>
            <ErrorLine id={`${id}-${option.key}`}>{error}</ErrorLine>
          </div>;
        })}
        {draft.options.length < CHOICE_OPTIONS_MAX && <button type="button" className={css.quotaAdd} onClick={() => setEditing({ key: null })}><Plus aria-hidden />Tambah pilihan</button>}
      </section>
      <ErrorLine>{errors.options}</ErrorLine>

      <ClosesField draft={draft} onChange={next => change({ day: next.day, time: next.time })} error={errors.closes} now={now} ahead={CHOICE_EDIT_MAX_DAYS} />
    </ScreenContent>

    <ActionBar><Button block onClick={save} loading={saving} loadingLabel="Menyimpan…">Simpan</Button></ActionBar>

    <OptionSheet open={editing !== null} option={editingOption} others={draft.options.filter(option => option.key !== editing?.key)} onClose={() => setEditing(null)}
      onSave={value => {
        change({ options: editingOption ? draft.options.map(option => option.key === editingOption.key ? { ...option, ...value } : option) : [...draft.options, { key: nextKey(), ...value }] });
        setEditing(null);
      }}
      onRemove={editingOption && takenOf(editingOption.key) === 0 ? () => { change({ options: draft.options.filter(option => option.key !== editingOption.key) }); setEditing(null); } : undefined} />
  </>;
}
