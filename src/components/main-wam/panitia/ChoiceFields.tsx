"use client";

import { useState } from "react";
import { CalendarDays, Check, CircleAlert, Clock, Minus, Plus, Trash2 } from "lucide-react";
import { useT } from "@/components/main-wam/i18n";
import { Button, IconButton, List, ListRow, Segmented, SelectField, Sheet, TextField } from "@/components/main-wam/ui";
import { formatMinutes, parseClock, shortDate } from "@/lib/main-wam/panitia/format";
import { CHOICE_DETAIL_MAX, CHOICE_LABEL_MAX, CHOICE_OPTIONS_MAX, choiceInputSchema, choiceOptionInputSchema, closesAtProblem, type ChoiceInput, type ChoiceMode } from "@/lib/main-wam/pilihan";
import { wibDate, wibInstant } from "@/lib/main-wam/rundown";
import css from "./panitia.module.css";
import own from "./announce.module.css";

/*
 * Pengumuman baru with a choice (21c, FigCraft batch9az): "Jawaban peserta" (Pilih satu, Pilih
 * beberapa with "Paling banyak N", or Tanpa pilihan), the options (each opens a sheet: name, details,
 * stock), and "Tutup pilihan" (a day in the next week and a time typed like Sampai). The form keeps a
 * draft; checkChoice turns it into what the server takes (choiceInputSchema), or the errors per field.
 */

const DAY = 86_400_000;
let seq = 0;
export const nextKey = () => `opsi-${++seq}`;

export type DraftOption = { key: string; label: string; detail: string; stock: number | null };
export type ChoiceDraft = { mode: "tanpa" | ChoiceMode; maxPicks: number; options: DraftOption[]; day: string; time: string };
export type ChoiceErrors = { options?: string; maxPicks?: string; closes?: string; rows?: Record<string, string> };

/** A plain announcement; once a choice is picked it closes tomorrow at 18.00 (WIB) unless changed. */
export function defaultChoiceDraft(now: Date): ChoiceDraft {
  return { mode: "tanpa", maxPicks: 2, options: [], day: wibDate(new Date(now.getTime() + DAY).toISOString()), time: "18.00" };
}

/** The draft's closing moment, or null when the time is not a time. */
export function closesInstant(draft: Pick<ChoiceDraft, "day" | "time">): string | null {
  const minutes = parseClock(draft.time);
  if (minutes === null) return null;
  return new Date(wibInstant(draft.day, formatMinutes(minutes).replace(".", ":"))).toISOString();
}

/** What Kirim sends as `choice` (null for a plain announcement), or the errors to show. */
export function checkChoice(draft: ChoiceDraft, now: Date, clockError: string): { choice: ChoiceInput | null; errors: ChoiceErrors } {
  if (draft.mode === "tanpa") return { choice: null, errors: {} };
  const errors: ChoiceErrors = {};
  const closesAt = closesInstant(draft);
  if (!closesAt) errors.closes = clockError;
  else {
    const problem = closesAtProblem(closesAt, now);
    if (problem) errors.closes = problem;
  }
  const parsed = choiceInputSchema.safeParse({
    mode: draft.mode, maxPicks: draft.mode === "satu" ? 1 : draft.maxPicks, closesAt: closesAt ?? "",
    options: draft.options.map(({ label, detail, stock }) => ({ label, detail, stock })),
  });
  if (!parsed.success) for (const issue of parsed.error.issues) {
    const [first, index] = issue.path;
    if (first === "options" && typeof index === "number") {
      const key = draft.options[index]?.key;
      if (key) { errors.rows ??= {}; errors.rows[key] ??= issue.message; }
    } else if (first === "options") errors.options ??= issue.message;
    else if (first === "maxPicks") errors.maxPicks ??= issue.message;
    else if (first === "closesAt") errors.closes ??= issue.message;
    else errors.options ??= issue.message;
  }
  const failed = !!(errors.options || errors.maxPicks || errors.closes || (errors.rows && Object.keys(errors.rows).length));
  return { choice: !failed && parsed.success ? parsed.data : null, errors };
}

const ErrorLine = ({ id, text }: { id?: string; text?: string }) => text ? <p id={id} className={css.errorText} role="alert"><CircleAlert aria-hidden />{text}</p> : null;

/** "Jawaban peserta" and, for a choice, "Paling banyak N" and the list of options. */
export function ChoiceFields({ draft, onChange, errors }: { draft: ChoiceDraft; onChange: (next: ChoiceDraft) => void; errors: ChoiceErrors }) {
  const t = useT();
  const [editing, setEditing] = useState<{ key: string | null } | null>(null);
  const modes: { value: ChoiceDraft["mode"]; title: string; sub?: string }[] = [
    { value: "satu", title: t("announce.answer.satu"), sub: t("announce.answer.satuSub") },
    { value: "beberapa", title: t("announce.answer.beberapa"), sub: draft.mode === "beberapa" ? t("announce.max", { n: draft.maxPicks }) : t("announce.answer.beberapaSub") },
    { value: "tanpa", title: t("announce.answer.none") },
  ];
  const maxAllowed = Math.max(2, draft.options.length);
  const editingOption = editing?.key ? draft.options.find(option => option.key === editing.key) ?? null : null;

  return <>
    <fieldset className={css.radios}>
      <legend>{t("announce.answer")}</legend>
      {modes.map(mode => <label key={mode.value} className={css.radio}>
        <input className={css.radioInput} type="radio" name="jawaban" value={mode.value} checked={draft.mode === mode.value} onChange={() => onChange({ ...draft, mode: mode.value })} />
        <span className={css.radioText}><span className={css.radioTitle}>{mode.title}</span>{mode.sub && <span className={css.radioSub}>{mode.sub}</span>}</span>
        <span className={css.radioMark} aria-hidden />
      </label>)}
    </fieldset>

    {draft.mode === "beberapa" && <div className={own.stepper} role="group" aria-labelledby="mw-max-label" aria-describedby={errors.maxPicks ? "mw-max-galat" : undefined}>
      <span id="mw-max-label" className={own.stepperLabel}>{t("announce.max.label")}</span>
      <IconButton icon={<Minus />} label={t("announce.max.less")} variant="tonal" disabled={draft.maxPicks <= 2} onClick={() => onChange({ ...draft, maxPicks: Math.max(2, draft.maxPicks - 1) })} />
      <output className={own.stepperValue} aria-live="polite">{draft.maxPicks}</output>
      <IconButton icon={<Plus />} label={t("announce.max.more")} variant="tonal" disabled={draft.maxPicks >= Math.min(CHOICE_OPTIONS_MAX, maxAllowed)} onClick={() => onChange({ ...draft, maxPicks: Math.min(CHOICE_OPTIONS_MAX, draft.maxPicks + 1) })} />
    </div>}
    {draft.mode === "beberapa" && <ErrorLine id="mw-max-galat" text={errors.maxPicks} />}

    {draft.mode !== "tanpa" && <section className={own.choiceList} aria-labelledby="mw-pilihan-judul">
      <h3 id="mw-pilihan-judul" className={own.choiceHeading}>{t("announce.options", { n: draft.options.length })}</h3>
      <div className={own.optionCard}>
        {draft.options.map(option => {
          const error = errors.rows?.[option.key];
          return <button key={option.key} type="button" className={own.optionRow} onClick={() => setEditing({ key: option.key })} aria-describedby={error ? `mw-opsi-${option.key}` : undefined}>
            <span className={own.optionTitle}>{option.label || t("announce.option.newTitle")}<span className={own.optionStock}>{" · "}{option.stock === null ? t("announce.option.unlimited") : t("announce.option.stock", { n: option.stock })}</span></span>
            {option.detail && <span className={own.optionDetail}>{option.detail}</span>}
            {error && <span id={`mw-opsi-${option.key}`} className={css.errorText}><CircleAlert aria-hidden />{error}</span>}
          </button>;
        })}
        {draft.options.length < CHOICE_OPTIONS_MAX
          ? <button type="button" className={own.addRow} onClick={() => setEditing({ key: null })}><Plus aria-hidden />{t("announce.options.add")}</button>
          : <p className={own.hint}>{t("announce.options.full", { n: CHOICE_OPTIONS_MAX })}</p>}
      </div>
      <ErrorLine text={errors.options} />
    </section>}

    <OptionSheet open={editing !== null} option={editingOption} others={draft.options.filter(option => option.key !== editing?.key)} onClose={() => setEditing(null)}
      onSave={value => {
        const options = editingOption ? draft.options.map(option => option.key === editingOption.key ? { ...option, ...value } : option) : [...draft.options, { key: nextKey(), ...value }];
        onChange({ ...draft, options });
        setEditing(null);
      }}
      onRemove={editingOption ? () => {
        const options = draft.options.filter(option => option.key !== editingOption.key);
        onChange({ ...draft, options, maxPicks: Math.min(draft.maxPicks, Math.max(2, options.length)) });
        setEditing(null);
      } : undefined} />
  </>;
}

/** One option in a sheet: its name, details, and stock (Tanpa batas, or a number of places). */
export function OptionSheet({ open, option, others, onClose, onSave, onRemove }: {
  open: boolean;
  option: DraftOption | null;
  others: DraftOption[];
  onClose: () => void;
  onSave: (value: Omit<DraftOption, "key">) => void;
  onRemove?: () => void;
}) {
  const t = useT();
  return <Sheet open={open} onClose={onClose} title={option ? t("announce.option.editTitle") : t("announce.option.newTitle")}>
    {open && <OptionForm key={option?.key ?? "baru"} option={option} others={others} onSave={onSave} onRemove={onRemove} />}
  </Sheet>;
}

function OptionForm({ option, others, onSave, onRemove }: { option: DraftOption | null; others: DraftOption[]; onSave: (value: Omit<DraftOption, "key">) => void; onRemove?: () => void }) {
  const t = useT();
  const [label, setLabel] = useState(option?.label ?? "");
  const [detail, setDetail] = useState(option?.detail ?? "");
  const [limited, setLimited] = useState<"tanpa" | "terbatas">(option?.stock != null ? "terbatas" : "tanpa");
  const [stock, setStock] = useState(option?.stock != null ? String(option.stock) : "");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function save() {
    const found: Record<string, string> = {};
    const amount = limited === "terbatas" ? (/^\d+$/.test(stock.trim()) ? Number(stock.trim()) : NaN) : null;
    if (amount !== null && Number.isNaN(amount)) found.stock = t("announce.option.stockError");
    const parsed = choiceOptionInputSchema.safeParse({ label, detail, stock: amount !== null && Number.isNaN(amount) ? null : amount });
    if (!parsed.success) for (const issue of parsed.error.issues) found[String(issue.path[0])] ??= issue.message;
    if (!found.label && others.some(other => other.label.trim().toLocaleLowerCase("id") === label.trim().toLocaleLowerCase("id"))) found.label = "Nama pilihan sudah ada.";
    setErrors(found);
    if (Object.keys(found).length || !parsed.success) return;
    onSave({ label: parsed.data.label, detail: parsed.data.detail, stock: parsed.data.stock });
  }

  return <div className={own.stack}>
    <TextField label={t("announce.option.label")} value={label} onChange={event => { setLabel(event.target.value); setErrors(current => ({ ...current, label: "" })); }}
      maxLength={CHOICE_LABEL_MAX} showCount error={errors.label || undefined} autoComplete="off" enterKeyHint="next" />
    <TextField label={t("announce.option.detail")} optional value={detail} onChange={event => setDetail(event.target.value)} maxLength={CHOICE_DETAIL_MAX} showCount
      help={t("announce.option.detailHelp")} error={errors.detail || undefined} autoComplete="off" />
    <div className={own.stack}>
      <span className={own.fieldLabel} id="mw-stok-label">{t("announce.option.stockLabel")}</span>
      <Segmented label={t("announce.option.stockLabel")} value={limited} onChange={value => { setLimited(value); setErrors(current => ({ ...current, stock: "" })); }}
        options={[{ value: "tanpa", label: t("announce.option.stockNone") }, { value: "terbatas", label: t("announce.option.stockLimited") }]} />
      {limited === "terbatas" && <TextField label={t("announce.option.stockCount")} inputMode="numeric" autoComplete="off" value={stock} className={css.half}
        onChange={event => { setStock(event.target.value); setErrors(current => ({ ...current, stock: "" })); }} error={errors.stock || undefined} />}
      {limited === "terbatas" && <p className={own.hint}>{t("announce.option.stockHelp")}</p>}
    </div>
    <Button block icon={<Check />} onClick={save}>{t("announce.option.save")}</Button>
    {onRemove && <Button block variant="danger-text" icon={<Trash2 />} onClick={onRemove}>{t("announce.option.remove")}</Button>}
  </div>;
}

/** The next eight days (WIB), today first, for "Tutup pilihan"; `ahead` for another number of days after today. */
export function closeDays(now: Date, ahead = 7): string[] {
  return Array.from({ length: ahead + 1 }, (_, index) => wibDate(new Date(now.getTime() + index * DAY).toISOString()));
}

/** "Tutup pilihan": the day (a sheet of the next days, eight unless `ahead` says otherwise) and the time, typed like Sampai. */
export function ClosesField<T extends Pick<ChoiceDraft, "day" | "time">>({ draft, onChange, error, now, ahead }: { draft: T; onChange: (next: T) => void; error?: string; now: Date; ahead?: number }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const days = closeDays(now, ahead);
  const today = days[0];
  const dayName = (date: string) => date === today ? `${t("announce.closes.today")}, ${shortDate(date)}` : shortDate(date);
  return <fieldset className={own.closes} aria-describedby={error ? "mw-tutup-galat" : "mw-tutup-bantu"}>
    <legend className={own.fieldLabel}>{t("announce.closes")}</legend>
    <div className={own.closesRow}>
      <SelectField className={own.closesDay} label={t("announce.closes.day")} icon={<CalendarDays />} value={dayName(draft.day)} expanded={open} onClick={() => setOpen(true)} />
      <TextField className={own.closesTime} label={t("announce.closes.time")} icon={<Clock />} inputMode="decimal" autoComplete="off" value={draft.time}
        onChange={event => onChange({ ...draft, time: event.target.value })}
        onBlur={() => { const minutes = parseClock(draft.time); if (minutes !== null) onChange({ ...draft, time: formatMinutes(minutes) }); }} />
    </div>
    {error ? <ErrorLine id="mw-tutup-galat" text={error} /> : <p id="mw-tutup-bantu" className={own.hint}>{t("announce.closes.help")}</p>}
    <Sheet open={open} onClose={() => setOpen(false)} title={t("announce.closes.dayTitle")} flush>
      {open && <List plain inset={16} label={t("announce.closes.dayTitle")}>
        {days.map(date => <ListRow key={date} title={dayName(date)} aria-pressed={date === draft.day} chevron={false}
          trailing={date === draft.day ? <Check aria-hidden className={own.dayCheck} /> : undefined}
          onClick={() => { onChange({ ...draft, day: date }); setOpen(false); }} />)}
      </List>}
    </Sheet>
  </fieldset>;
}
