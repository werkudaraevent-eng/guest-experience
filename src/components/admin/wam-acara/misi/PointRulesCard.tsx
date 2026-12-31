"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Card, ConsoleButton } from "@/components/console";
import { Notice } from "@/components/ui";
import { AdminApiError, adminRequest, errorMessage } from "@/components/admin/shared/api";
import { ToastLine, useToastLine } from "@/components/admin/wam-acara/kelompok/parts";
import { DEFAULT_POINT_RULES, type PointRules } from "@/lib/main-wam/poin";
import { mainWamAdminPath } from "@/lib/routes";
import css from "./misi-admin.module.css";

/** Admin WAM 2026 → Misi → Pengaturan → Aturan poin. Not in routes.ts yet (that file is shared). */
export const POINT_RULES_API = "/api/admin/wam2026/misi/aturan-poin";

/** `interaction`: migration 202612270020 is in; before it the numbers for reactions and comments are not asked. `instan`: 202612280030, the same for Instan. */
export type PointRulesState = { rules: PointRules; migrated: boolean; interaction: boolean; instan: boolean; /** 202612310030: a post earns by its quality. */ fair: boolean };
type Key = keyof PointRules;
type Draft = Record<Key, string>;

/* The ranges of pointRulesSchema (src/lib/main-wam/poin.ts), checked here first to say it in Indonesian. */
const FIELDS: { key: Key; label: string; hint: string; max: number }[] = [
  { key: "momenPoints", label: "Poin tiap posting Momen", hint: `Bawaan ${DEFAULT_POINT_RULES.momenPoints}.`, max: 1000 },
  { key: "momenPeoplePoints", label: "Poin posting dengan wajah orang", hint: `Bawaan ${DEFAULT_POINT_RULES.momenPeoplePoints}, pengganti poin posting. Isi sama dengan poin posting kalau tidak mau dibedakan.`, max: 1000 },
  { key: "momenDoubtPoints", label: "Poin posting yang diragukan AI", hint: `Bawaan ${DEFAULT_POINT_RULES.momenDoubtPoints}. Isi 0 kalau tidak dapat poin. Tandai wajar di Pemantau memberi poin penuh.`, max: 1000 },
  { key: "momenCooldownMin", label: "Jeda antar posting yang dapat poin (menit)", hint: `Bawaan ${DEFAULT_POINT_RULES.momenCooldownMin}. Posting di dalam jeda tetap tampil, tanpa poin. Jeda yang sama berlaku untuk bonus gratitude.`, max: 1440 },
  { key: "instanPoints", label: "Poin tiap Instan", hint: `Bawaan ${DEFAULT_POINT_RULES.instanPoints}. Instan bisa dikirim lebih sering, jadi biasanya lebih kecil dari posting.`, max: 100 },
  { key: "instanDailyMax", label: "Batas poin Instan per hari", hint: `Bawaan ${DEFAULT_POINT_RULES.instanDailyMax} per orang. Isi 0 untuk mematikan.`, max: 1000 },
  { key: "gratitudeMin", label: "Bonus gratitude minimum", hint: `Bawaan ${DEFAULT_POINT_RULES.gratitudeMin}.`, max: 1000 },
  { key: "gratitudeMax", label: "Bonus gratitude maksimum", hint: `Bawaan ${DEFAULT_POINT_RULES.gratitudeMax}.`, max: 1000 },
  { key: "karbonPoints", label: "Poin Jejak karbon", hint: `Bawaan ${DEFAULT_POINT_RULES.karbonPoints}. Sekali per orang, cukup isi salah satu.`, max: 1000 },
  { key: "reactionPoints", label: "Poin tiap reaksi", hint: `Bawaan ${DEFAULT_POINT_RULES.reactionPoints}. Untuk foto orang lain di Momen.`, max: 100 },
  { key: "commentPoints", label: "Poin tiap foto yang dikomentari", hint: `Bawaan ${DEFAULT_POINT_RULES.commentPoints}. Sekali per foto orang lain, berapa pun komentarnya.`, max: 100 },
  { key: "interactionDailyMax", label: "Batas poin reaksi dan komentar per hari", hint: `Bawaan ${DEFAULT_POINT_RULES.interactionDailyMax} per orang, digabung. Isi 0 untuk mematikan. Perubahan menghitung ulang semua hari.`, max: 1000 },
  { key: "interactionHalfUntil", label: "Dihitung setengah sampai", hint: `Bawaan ${DEFAULT_POINT_RULES.interactionHalfUntil}. Poin reaksi dan komentar di atas batas harian dihitung setengah sampai angka ini, lalu sepersepuluh. Isi 0 supaya berhenti di batas harian.`, max: 1000 },
];

const INTERACTION: readonly Key[] = ["reactionPoints", "commentPoints", "interactionDailyMax"];
const INSTAN: readonly Key[] = ["instanPoints", "instanDailyMax"];

const FAIR: readonly Key[] = ["momenPeoplePoints", "momenDoubtPoints", "interactionHalfUntil"];

const toDraft = (rules: PointRules): Draft => ({
  momenPoints: String(rules.momenPoints), momenCooldownMin: String(rules.momenCooldownMin), gratitudeMin: String(rules.gratitudeMin),
  gratitudeMax: String(rules.gratitudeMax), karbonPoints: String(rules.karbonPoints),
  reactionPoints: String(rules.reactionPoints), commentPoints: String(rules.commentPoints), interactionDailyMax: String(rules.interactionDailyMax),
  instanPoints: String(rules.instanPoints), instanDailyMax: String(rules.instanDailyMax),
  momenPeoplePoints: String(rules.momenPeoplePoints), momenDoubtPoints: String(rules.momenDoubtPoints), interactionHalfUntil: String(rules.interactionHalfUntil),
});

/** The rules from the form, or what is wrong per field. */
export function checkPointDraft(draft: Draft): { rules: PointRules; errors: null } | { rules: null; errors: Partial<Record<Key, string>> } {
  const errors: Partial<Record<Key, string>> = {};
  const rules = {} as PointRules;
  for (const field of FIELDS) {
    const text = draft[field.key].trim();
    const value = Number(text);
    if (!/^\d+$/.test(text)) errors[field.key] = "Isi angka bulat, 0 atau lebih.";
    else if (value > field.max) errors[field.key] = `Paling banyak ${field.max}.`;
    else rules[field.key] = value;
  }
  if (!errors.gratitudeMin && !errors.gratitudeMax && rules.gratitudeMin > rules.gratitudeMax) errors.gratitudeMin = "Minimum tidak boleh lebih besar dari maksimum.";
  return Object.keys(errors).length ? { rules: null, errors } : { rules, errors: null };
}

/**
 * The points for Momen posts, the AI's gratitude bonus, Jejak karbon, reactions and comments. They count for the person and
 * their team. `initial` comes from the page; without it (the dev preview) the card asks the API.
 */
export function PointRulesCard({ initial }: { initial?: PointRulesState }) {
  const id = useId();
  const [state, setState] = useState<PointRulesState | null>(initial ?? null);
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial?.rules ?? DEFAULT_POINT_RULES));
  const [errors, setErrors] = useState<Partial<Record<Key, string>>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToastLine();

  useEffect(() => {
    if (initial) return;
    let live = true;
    adminRequest<PointRulesState>(POINT_RULES_API)
      .then(result => { if (live && result.data) { setState(result.data); setDraft(toDraft(result.data.rules)); } })
      .catch(error => { if (live) { setState({ rules: { ...DEFAULT_POINT_RULES }, migrated: false, interaction: false, instan: false, fair: false }); setProblem(errorMessage(error)); } });
    return () => { live = false; };
  }, [initial]);

  async function save() {
    const checked = checkPointDraft(draft);
    setErrors(checked.errors ?? {});
    setProblem(null);
    if (!checked.rules) return;
    setBusy(true);
    try {
      const result = await adminRequest<PointRulesState>(POINT_RULES_API, { method: "POST", body: JSON.stringify(checked.rules) });
      if (result.data) { setState(result.data); setDraft(toDraft(result.data.rules)); }
      say(result.message || "Aturan poin tersimpan.");
    } catch (error) {
      const fields = error instanceof AdminApiError ? error.fieldErrors : undefined;
      if (fields) setErrors(Object.fromEntries(FIELDS.filter(field => fields[field.key]?.length).map(field => [field.key, fields[field.key][0]])));
      setProblem(errorMessage(error));
    } finally { setBusy(false); }
  }

  const migrated = state?.migrated ?? true, interaction = state?.interaction ?? false, instan = state?.instan ?? false, fair = state?.fair ?? false;
  return <Card title="Aturan poin" id="aturan-poin">
    <p className={css.small}>Poin ini masuk utuh ke poin pribadi, dan ke poin tim sebagai rata-rata semua anggota. Bonus gratitude diberi AI saat status posting berisi rasa syukur; batas skornya ada di <Link href={mainWamAdminPath.ai}>Verifikasi AI</Link>.</p>
    {!state && <p className={css.small} role="status">Memuat aturan poin</p>}
    {state && !migrated && <Notice tone="warning">Menunggu migrasi 202612230002. Sampai itu, angka bawaan yang dipakai.</Notice>}
    {state && migrated && !interaction && <Notice tone="warning">Poin reaksi dan komentar menunggu migrasi 202612270020. Sampai itu, keduanya belum memberi poin.</Notice>}
    {state && migrated && interaction && !instan && <Notice tone="warning">Poin Instan menunggu migrasi 202612280030. Sampai itu, Instan belum memberi poin.</Notice>}
    {state && migrated && interaction && instan && !fair && <Notice tone="warning">Poin sesuai kualitas dan poin yang menurun menunggu migrasi 202612310030. Sampai itu, semua posting bernilai sama.</Notice>}
    {problem && <Notice tone="error">{problem}</Notice>}
    {state && <form className={css.form} noValidate onSubmit={event => { event.preventDefault(); void save(); }}>
      <div className={css.formGrid}>
        {FIELDS.filter(field => (interaction || !INTERACTION.includes(field.key)) && (instan || !INSTAN.includes(field.key)) && (fair || !FAIR.includes(field.key))).map(field => {
          const error = errors[field.key];
          return <div key={field.key} className="field">
            <label htmlFor={`${id}-${field.key}`}>{field.label}</label>
            <input id={`${id}-${field.key}`} className="input" type="number" inputMode="numeric" min={0} max={field.max} step={1} value={draft[field.key]}
              aria-invalid={error ? true : undefined} aria-describedby={`${id}-${field.key}-hint${error ? ` ${id}-${field.key}-error` : ""}`}
              onChange={event => setDraft({ ...draft, [field.key]: event.target.value })} />
            <span id={`${id}-${field.key}-hint`} className={css.small}>{field.hint}</span>
            {error && <span id={`${id}-${field.key}-error`} className={css.fieldError}>{error}</span>}
          </div>;
        })}
      </div>
      <div className={css.actions}>
        <ConsoleButton type="submit" variant="primary" disabled={busy || !migrated}>{busy ? "Menyimpan" : "Simpan aturan poin"}</ConsoleButton>
        <ConsoleButton type="button" disabled={busy} onClick={() => { setDraft(toDraft(DEFAULT_POINT_RULES)); setErrors({}); }}>Pakai angka bawaan</ConsoleButton>
      </div>
    </form>}
    <ToastLine text={toast} />
  </Card>;
}
