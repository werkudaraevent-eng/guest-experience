import { criteriaProblem, DEFAULT_BOD_WEIGHT } from "./penilaian";
import { PLAIN_VOTE, STAGE_VOTE, VOTE_MINUTES_MAX, VOTE_OPTIONS_MAX, type VoteSaveInput, type VoteSettings } from "./vote";

/*
 * A vote while someone fills it in, in Admin WAM or on the panitia's phone: options with a key of their own, so
 * a row keeps its field while names and order change. Pure; what is saved is checked again by voteSaveSchema.
 */

export type DraftOption = { key: string; id?: string; label: string };
export type VoteDraft = { id?: string; title: string; description: string; durationMin: number; options: DraftOption[]; settings: VoteSettings };
/** A saved vote, as far as a draft needs it. */
type Saved = Omit<VoteDraft, "options" | "id"> & { id: string; options: { id: string; label: string }[] };

let counter = 0;
export const newKey = () => `baru-${++counter}`;
export const asOptions = (labels: readonly string[]): DraftOption[] => labels.map(label => ({ key: newKey(), label }));

/** A new vote over every kelompok, plain or the way a stage show is judged. */
export const newDraft = (teams: readonly string[], kind: "biasa" | "penampilan" = "biasa"): VoteDraft => ({
  title: "", description: "", durationMin: 10, options: asOptions(teams.length ? teams : ["", ""]), settings: structuredClone(kind === "penampilan" ? STAGE_VOTE : PLAIN_VOTE),
});
export const editDraft = ({ id, title, description, durationMin, options, settings }: Saved): VoteDraft =>
  ({ id, title, description, durationMin, options: options.map(option => ({ key: option.id, id: option.id, label: option.label })), settings: structuredClone(settings) });
export const copyDraft = (saved: Saved): VoteDraft =>
  ({ ...editDraft(saved), id: undefined, title: `${saved.title} (salinan)`.slice(0, 80), options: asOptions(saved.options.map(option => option.label)) });

export const filledOptions = (options: readonly DraftOption[]) => options.filter(option => option.label.trim());
/** The kelompok not among the options yet; empty when they would not fit. */
export function missingTeams(options: readonly DraftOption[], teams: readonly string[]): string[] {
  const filled = filledOptions(options);
  const names = new Set(filled.map(option => option.label.trim().toLowerCase()));
  const missing = teams.filter(name => !names.has(name.toLowerCase()));
  return filled.length + missing.length <= VOTE_OPTIONS_MAX ? missing : [];
}

/** What keeps this draft from being saved, or null. */
export function draftProblem({ title, options, settings, durationMin }: VoteDraft): string | null {
  const filled = filledOptions(options);
  if (!title.trim()) return "Isi judul vote.";
  if (filled.length < 2) return "Isi minimal dua pilihan.";
  if (new Set(filled.map(option => option.label.trim().toLowerCase())).size < filled.length) return "Ada pilihan yang namanya sama.";
  if (!settings.turns && (durationMin < 1 || durationMin > VOTE_MINUTES_MAX)) return `Durasi 1 sampai ${VOTE_MINUTES_MAX} menit.`;
  return criteriaProblem(settings.criteria);
}

export const draftInput = ({ id, title, description, durationMin, options, settings }: VoteDraft): VoteSaveInput => ({
  ...(id ? { id } : {}), title: title.trim(), description: description.trim(), durationMin, settings,
  options: filledOptions(options).map(option => ({ ...(option.id ? { id: option.id } : {}), label: option.label.trim() })),
});

export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** "OPUS, HAIKU , ,NEON" → the options, trimmed, empty ones and repeats left out. */
export function splitOptions(value: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of value.split(/[,\n]/)) {
    const label = part.trim();
    const key = label.toLowerCase();
    if (!label || seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

/** A pasted list ("A, B" or one per line) fills one option each, from row `index` on; null when it is a single name. */
export function pasteOptions(options: readonly DraftOption[], index: number, text: string): DraftOption[] | null {
  const labels = splitOptions(text).map(label => label.slice(0, 60));
  if (labels.length < 2) return null;
  const [first, ...rest] = labels;
  return [...options.slice(0, index), { ...options[index], label: first }, ...asOptions(rest), ...options.slice(index + 1)].slice(0, VOTE_OPTIONS_MAX);
}

/** Who judges, as the forms offer it: everyone the same, participants and BOD by their share, or the COE and BOD juries alone. */
export type JudgeMode = "setara" | "persen" | "juri";
export const judgeMode = ({ bodWeight, coe }: VoteSettings): JudgeMode => (coe ? "juri" : bodWeight === null ? "setara" : "persen");
export const JUDGE_SETTINGS: Record<JudgeMode, Pick<VoteSettings, "bodWeight" | "coe">> = {
  setara: { bodWeight: null, coe: false }, persen: { bodWeight: DEFAULT_BOD_WEIGHT, coe: false }, juri: { bodWeight: null, coe: true },
};
/** Where the shares of the COE and BOD juries start once the panitia sets them: half and half. */
export const JURY_BOD_WEIGHT = 50;
