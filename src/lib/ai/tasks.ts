/*
 * Every task that asks the assistant (src/lib/server/ai/assistant.ts), with the name "Pemakaian AI" in Admin WAM 2026
 * shows. A new task adds its key here: the assistant takes no request without one, so nothing goes uncounted.
 */
export const AI_TASK_LABELS = {
  moxy: "Moxy",
  momen_kualitas: "Penilaian posting Timeline",
  momen_gratitude: "Bonus syukur",
  night_bingo: "Foto BNS Bingo Thriller",
  nilai_nama: "Guess the Person",
  misi_foto: "Foto misi",
  wahana_jtp1: "Foto Jatim Park",
  uji_prompt: "Uji prompt di Admin",
  tanya_data: "Tanya data BOD (Pra WAM)",
  baca_bukti: "Uji baca foto WLM",
} as const;
export type AiTask = keyof typeof AI_TASK_LABELS;

/** A key from the database, also one an older or newer version wrote. */
export const aiTaskLabel = (task: string): string => (Object.hasOwn(AI_TASK_LABELS, task) ? AI_TASK_LABELS[task as AiTask] : task);
