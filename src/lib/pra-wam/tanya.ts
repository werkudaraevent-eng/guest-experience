import { z } from "zod";

/*
 * Tanya data (10 Des 2026): what the browser and the server share about BoD asking the assistant about WAM. The
 * conversation lives in the browser only; each question carries the turns before it.
 */

export const ASK_QUESTION_MAX = 1000;
export const ASK_HISTORY_TURNS = 10;
export const ASK_TURN_MAX = 4000;

export type AskTurn = { role: "user" | "assistant"; text: string };
export const askSchema = z.object({
  question: z.string().trim().min(2, "Tulis pertanyaannya.").max(ASK_QUESTION_MAX, `Pertanyaan paling panjang ${ASK_QUESTION_MAX} karakter.`),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(ASK_TURN_MAX) })).max(ASK_HISTORY_TURNS),
});
export type AskInput = z.infer<typeof askSchema>;
export type AskAnswer = { answer: string; sources: string[] };

/** Questions to start from, each answerable from what WAM holds. */
export const askStarters = [
  "Departemen mana yang kehadirannya paling rendah?",
  "Sesi apa saja yang berlangsung minggu ini?",
  "Berapa orang yang sudah selesai mengisi kuesioner?",
  "Siapa saja yang menjawab suka olahraga di kuesioner?",
] as const;
