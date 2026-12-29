import { z } from "zod";

/*
 * The Pasar Loop + AI Lab (owner, 29 Dec 2026): the guide and the worksheet of what a kelompok looks into about the product
 * it finds at the market (docs/main-wam/KONTRAK.md, "The Pasar Loop + AI Lab"). The words are in i18n/<lang>/pasar.ts.
 * Pure: shared by the screen, the API and the tests.
 */

/** The questions by part. An id is part of the saved key, so it stays with its question: never renumber, only add. */
export const PASAR_PARTS = [
  { key: "produk", questions: ["01", "02", "03", "04"] },
  { key: "penjual", questions: ["05", "06", "07", "08"] },
  { key: "ide", questions: ["09", "10", "11", "12"] },
] as const;
export type PasarPart = (typeof PASAR_PARTS)[number]["key"];
export type PasarQuestion = (typeof PASAR_PARTS)[number]["questions"][number];
export const PASAR_QUESTIONS: readonly PasarQuestion[] = PASAR_PARTS.flatMap(part => [...part.questions]);
export const PASAR_ANSWER_MAX = 600;

/** `at`: when it was saved; the next save names it, so two members never overwrite each other unseen. */
export type PasarAnswer = { text: string; at: string };
export type PasarAnswers = Partial<Record<PasarQuestion, PasarAnswer>>;
/** One kelompok's worksheet. */
export type PasarSheet = { group: { number: number; name: string }; answers: PasarAnswers };

export const pasarSaveSchema = z.object({
  question: z.enum(PASAR_QUESTIONS as [PasarQuestion, ...PasarQuestion[]]),
  text: z.string().trim().max(PASAR_ANSWER_MAX, `Paling banyak ${PASAR_ANSWER_MAX} huruf.`),
  /** The `at` of the answer this one replaces; null when there was none. */
  seen: z.string().max(40).nullable(),
});
export type PasarSave = z.infer<typeof pasarSaveSchema>;

/** The row of pw_settings (its keys hold at most 40 letters: the kelompok's id goes in without its hyphens). */
export const pasarKey = (groupId: string, question: PasarQuestion): string => `mwp_${groupId.replace(/-/g, "").toLowerCase()}_${question}`;

export function parsePasar(groupId: string, rows: readonly { key: string; value: unknown; updated_at: string }[]): PasarAnswers {
  const answers: PasarAnswers = {};
  for (const question of PASAR_QUESTIONS) {
    const row = rows.find(item => item.key === pasarKey(groupId, question));
    const text = (row?.value as { text?: unknown } | null | undefined)?.text;
    if (row && typeof text === "string") answers[question] = { text, at: row.updated_at };
  }
  return answers;
}

/** The sessions whose Detail sesi opens it: the market and the presentation, by their names so far. */
export const isPasarSession = (title: string): boolean => /\b(pasar|local) loop\b|\bpasar experience\b|\bai lab\b|\bworkshop\b|\bgelar karya\b/i.test(title);
