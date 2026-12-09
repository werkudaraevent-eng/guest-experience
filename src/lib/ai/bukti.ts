import { z } from "zod";
import type { ProofContext, ProofReading } from "@/components/wellbeing/read-proof";
import { dateProblem } from "@/lib/wellbeing/rules";

/*
 * Asisten AI, tugas "baca bukti" (9 Des 2026, docs/rancangan-asisten-ai.md): a WLM proof photo read by an
 * AI into the same ProofReading the phone's Tesseract reader gives (src/components/wellbeing/read-proof.ts),
 * so Catat can fill its form from either. The AI must answer JSON with, for each field, the value, how sure
 * it is, and the exact text it read; this file turns that into a reading, drops what the rules refuse
 * (a date outside the program, a number out of range, an activity not in the list), and compares a reading
 * with what an admin already checked (the admin's test in Super admin → Asisten AI).
 */

export type Sure = "tinggi" | "sedang" | "rendah";
export const PROOF_FIELDS = ["code", "date", "time", "steps", "kcal", "minutes"] as const;
export type ProofField = (typeof PROOF_FIELDS)[number];
export type AiProofReading = ProofReading & {
  sure: Partial<Record<ProofField, Sure>>;
  /** The exact text each value came from, for the person or admin to check. */
  quotes: Partial<Record<ProofField, string>>;
  /** Fields the server dropped after reading (a value the rules refuse). */
  dropped: ProofField[];
};

/** The system prompt: what to read, how, and the one JSON shape to answer with. */
export function proofInstructions(context: ProofContext): string {
  const sports = context.sports.map(item => `${item.code} = ${item.name}`).join("\n");
  const daily = context.daily.filter(item => item.mode !== "fixed").map(item => `${item.code} = ${item.name} (${item.mode === "steps" ? "dari jumlah langkah" : "dari durasi"})`).join("\n");
  return [
    "Kamu membaca foto bukti aktivitas karyawan untuk program wellbeing kantor: tangkapan layar jam pintar atau aplikasi olahraga (Samsung Health, Google Fit, Apple Fitness, Strava, Garmin, Huawei, Mi Fitness, dll.), dalam bahasa Indonesia atau Inggris.",
    "Tugasmu hanya menyalin angka dan keterangan yang benar-benar terlihat di foto. Jangan menebak, menghitung, atau mengarang. Bila sebuah nilai tidak terlihat jelas, isi null.",
    "",
    "Aturan membaca:",
    "- kalori: kalori yang dibakar saat aktivitas itu. Bila ada kalori aktif dan kalori total, ambil kalori aktif. Satuan kkal, kcal, Cal, kilokalori. Bukan target.",
    "- durasi_menit: lama aktivitas dalam menit, dibulatkan (1:05:30 = 66, \"45 mnt 20 dtk\" = 45, \"1 j 5 m\" = 65). Bukan jam mulai, bukan waktu tempuh per km.",
    "- langkah: jumlah langkah yang sudah ditempuh. Bukan target (\"/ 10.000\", \"Target 8.000\").",
    "- Angka Indonesia memakai titik untuk ribuan: \"8.214\" = 8214, \"1.234,5\" = 1234.5. Tulis angka di JSON sebagai angka biasa tanpa pemisah ribuan.",
    `- tanggal: tanggal aktivitas, format YYYY-MM-DD. Hari ini ${context.today}. Bila tahun tidak tampil, pakai tahun yang membuat tanggal itu tidak melewati hari ini. \"Hari ini\"/\"Today\" = ${context.today}. Bila tidak ada tanggal di foto, null.`,
    "- jam: jam mulai aktivitas bila tampil, format HH:MM 24 jam. Bila tidak tampil, null.",
    "- kegiatan: satu kode dari daftar di bawah yang paling sesuai dengan yang tertulis di foto. Olahraga yang tidak ada di daftar: sport.other. Bila tidak jelas aktivitas apa, null.",
    "",
    "Daftar olahraga:",
    sports,
    ...(daily ? ["", "Daftar kegiatan harian:", daily] : []),
    "",
    "Untuk setiap nilai beri \"yakin\": \"tinggi\" (terbaca jelas), \"sedang\" (terbaca tapi ada keraguan), atau \"rendah\" (samar atau mungkin salah), dan \"kutipan\": teks persis di foto tempat nilai itu dibaca (maks. 60 karakter).",
    "Jawab HANYA dengan satu objek JSON, tanpa teks lain, dengan bentuk:",
    "{\"kegiatan\":{\"nilai\":\"sport.running\",\"yakin\":\"tinggi\",\"kutipan\":\"Outdoor Run\"},\"tanggal\":{\"nilai\":\"2026-11-20\",\"yakin\":\"tinggi\",\"kutipan\":\"20 Nov\"},\"jam\":{\"nilai\":null,\"yakin\":\"rendah\",\"kutipan\":\"\"},\"langkah\":{\"nilai\":null,\"yakin\":\"rendah\",\"kutipan\":\"\"},\"kalori\":{\"nilai\":412,\"yakin\":\"tinggi\",\"kutipan\":\"412 KCAL aktif\"},\"durasi_menit\":{\"nilai\":34,\"yakin\":\"sedang\",\"kutipan\":\"34:01\"},\"judul\":\"Morning Run\"}",
  ].join("\n");
}

export const proofPrompt = (count: number) => count > 1
  ? `Ini ${count} foto bukti untuk satu aktivitas. Gabungkan yang terbaca dari semua foto.`
  : "Ini foto bukti satu aktivitas.";

const sureSchema = z.enum(["tinggi", "sedang", "rendah"]).catch("rendah");
const fieldSchema = z.object({ nilai: z.unknown().optional(), yakin: sureSchema.optional(), kutipan: z.unknown().optional() }).nullish().catch(null);
const answerSchema = z.object({
  kegiatan: fieldSchema, tanggal: fieldSchema, jam: fieldSchema, langkah: fieldSchema, kalori: fieldSchema, durasi_menit: fieldSchema,
  judul: z.unknown().optional(),
});

/** A number written by the model: a JSON number, or text like "8.214", "1.234,5", "412 kkal". */
export function numberOf(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const text = value.replace(/[^\d.,]/g, "");
  if (!text) return null;
  if (/^\d{1,3}(?:[.,]\d{3})+$/.test(text)) return Number(text.replace(/[.,]/g, ""));
  const both = /^(\d{1,3}(?:([.,])\d{3})+)([.,])(\d+)$/.exec(text);
  if (both && both[2] !== both[3]) return Number(`${both[1].replace(/[.,]/g, "")}.${both[4]}`);
  if (/^\d+[.,]\d+$/.test(text)) return Number(text.replace(",", "."));
  return /^\d+$/.test(text) ? Number(text) : null;
}

/** The first JSON object in the model's answer (some wrap it in ``` or a sentence). */
function jsonIn(text: string): unknown {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(text.slice(start, end + 1)); } catch { return null; }
}

/**
 * The model's answer as a reading, or null when it is not the JSON asked for. What the rules refuse is
 * emptied and listed in `dropped`: an activity not in the list, a date outside the program or in the
 * future, a time that is no clock, steps/kcal/minutes out of range.
 */
export function readingFromAnswer(text: string, context: ProofContext): AiProofReading | null {
  const parsed = answerSchema.safeParse(jsonIn(text));
  if (!parsed.success) return null;
  const answer = parsed.data;
  const sure: AiProofReading["sure"] = {}, quotes: AiProofReading["quotes"] = {}, dropped: ProofField[] = [];
  const take = <T>(field: ProofField, raw: z.infer<typeof fieldSchema>, read: (value: unknown) => T | null, allowed: (value: T) => boolean): T | null => {
    if (!raw || raw.nilai === null || raw.nilai === undefined || raw.nilai === "") return null;
    const value = read(raw.nilai);
    sure[field] = raw.yakin ?? "rendah";
    if (typeof raw.kutipan === "string" && raw.kutipan.trim()) quotes[field] = raw.kutipan.trim().slice(0, 80);
    if (value === null || !allowed(value)) { dropped.push(field); return null; }
    return value;
  };
  const sportCodes = new Set(context.sports.map(item => item.code));
  const dailyCodes = new Set(context.daily.filter(item => item.mode !== "fixed").map(item => item.code));
  const code = take("code", answer.kegiatan, value => typeof value === "string" ? value.trim() : null, value => sportCodes.has(value) || dailyCodes.has(value));
  const date = take("date", answer.tanggal, value => typeof value === "string" ? value.trim() : null,
    value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !dateProblem(value, context.today, context.backdateDays, context.programStart));
  const time = take("time", answer.jam, value => typeof value === "string" ? value.trim().replace(".", ":").padStart(5, "0") : null, value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value));
  const steps = take("steps", answer.langkah, numberOf, value => Number.isInteger(value) && value >= 1 && value <= 200_000);
  const kcalRaw = take("kcal", answer.kalori, numberOf, value => value >= 1 && value <= 20_000);
  const minutesRaw = take("minutes", answer.durasi_menit, numberOf, value => value >= 1 && value <= 1440);
  const kcal = kcalRaw === null ? null : Math.round(kcalRaw), minutes = minutesRaw === null ? null : Math.round(minutesRaw);
  const kind = code ? (sportCodes.has(code) ? "sport" : "daily") : kcal !== null ? "sport" : steps !== null ? "daily" : null;
  const title = typeof answer.judul === "string" && answer.judul.trim() ? answer.judul.trim().slice(0, 80) : null;
  return { kind, code, date, time, steps, kcal, minutes, title, sure, quotes, dropped };
}

/** Read again more carefully: the answer was not JSON, something was refused, or a value is doubtful. */
export const needsSecondLook = (reading: AiProofReading | null) =>
  !reading || reading.dropped.length > 0 || Object.values(reading.sure).some(value => value === "rendah");

/* ---------- The admin's test: a reading against what an admin checked ---------- */

export type ProofTruth = { code: string; date: string; time: string | null; steps: number | null; kcal: number | null; minutes: number | null };
export type FieldVerdict = "cocok" | "beda" | "kosong";
export type ProofVerdicts = Partial<Record<ProofField, FieldVerdict>>;

const near = (read: number, truth: number, absolute: number, share: number) => Math.abs(read - truth) <= Math.max(absolute, truth * share);

/**
 * Field by field, only for what the activity recorded: cocok (the same, numbers within a small margin:
 * kcal ±2 or 2%, minutes ±1, steps ±10 or 0.5%), beda (read something else), kosong (read nothing).
 */
export function compareProof(reading: Pick<ProofReading, ProofField>, truth: ProofTruth): ProofVerdicts {
  const verdicts: ProofVerdicts = {};
  const judge = (field: ProofField, same: boolean, read: unknown) => { verdicts[field] = read === null || read === undefined ? "kosong" : same ? "cocok" : "beda"; };
  judge("code", reading.code === truth.code, reading.code);
  judge("date", reading.date === truth.date, reading.date);
  if (truth.time) judge("time", reading.time === truth.time, reading.time);
  if (truth.steps !== null) judge("steps", reading.steps !== null && near(reading.steps, truth.steps, 10, .005), reading.steps);
  if (truth.kcal !== null) judge("kcal", reading.kcal !== null && near(reading.kcal, truth.kcal, 2, .02), reading.kcal);
  if (truth.minutes !== null) judge("minutes", reading.minutes !== null && near(reading.minutes, truth.minutes, 1, 0), reading.minutes);
  return verdicts;
}

export const proofFieldLabels: Record<ProofField, string> = { code: "Kegiatan", date: "Tanggal", time: "Jam", steps: "Langkah", kcal: "Kalori", minutes: "Durasi" };

/** Per field: how many were checked and how many matched. */
export function proofScore(results: readonly ProofVerdicts[]): Record<ProofField, { checked: number; matched: number }> {
  const score = Object.fromEntries(PROOF_FIELDS.map(field => [field, { checked: 0, matched: 0 }])) as Record<ProofField, { checked: number; matched: number }>;
  for (const verdicts of results) for (const field of PROOF_FIELDS) {
    const verdict = verdicts[field];
    if (!verdict) continue;
    score[field].checked += 1;
    if (verdict === "cocok") score[field].matched += 1;
  }
  return score;
}
