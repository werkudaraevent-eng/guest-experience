import { z } from "zod";
import type { MessageKey } from "./i18n";
import { isNavigator } from "./navigator";
import { CONTACTS_VISIBLE } from "./contacts-switch";
import type { MainWamViewer } from "./types";

/*
 * Tanya AI di Main WAM (24 Des 2026): a short question about WAM from the phone app, answered from what the
 * person may already see in the app (src/lib/server/ai/tugas/tanya-wam.ts). No history on the server. While the
 * sheet stays open the last 2 turns (question and answer) go with the next question, so "jam berapa itu?" works;
 * closing the sheet clears everything. Shared by the browser and the server. Pure.
 */

/**
 * The assistant's name (owner, 29 Dec 2026): Moxy, chosen by the owner (Ema before that). A name,
 * so it is the same in every language and never goes through the dictionaries.
 */
export const MOXY_NAME = "Moxy";

export const TANYA_QUESTION_MIN = 2;
export const TANYA_QUESTION_MAX = 500;
/** While open: the last 2 turns, each a question and its answer. */
export const TANYA_HISTORY_TURNS = 2;
export const TANYA_HISTORY_ITEMS = TANYA_HISTORY_TURNS * 2;
export const TANYA_TURN_MAX = 1500;

export type TanyaTurn = { role: "user" | "assistant"; text: string };

export const tanyaSchema = z.object({
  question: z.string().trim()
    .min(TANYA_QUESTION_MIN, "Tulis pertanyaannya.")
    .max(TANYA_QUESTION_MAX, `Pertanyaan paling panjang ${TANYA_QUESTION_MAX} karakter.`),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().trim().min(1).max(TANYA_TURN_MAX) }))
    .max(TANYA_HISTORY_ITEMS).default([]),
}).strict();
export type TanyaInput = z.infer<typeof tanyaSchema>;
export type TanyaAnswer = { answer: string };

/** Who is asking, as the app draws them: it picks the starters and the tools. */
export type TanyaRole = "peserta" | "panitia" | "bod" | "navigator";
export const TANYA_ROLES: readonly TanyaRole[] = ["peserta", "panitia", "bod", "navigator"];

/** Navigator WAM first (their own view), then BOD, then panitia; everyone else is a peserta. */
export function tanyaRoleOf(viewer: Pick<MainWamViewer, "roles" | "position">): TanyaRole {
  if (isNavigator(viewer)) return "navigator";
  if (viewer.roles.includes("bod")) return "bod";
  if (viewer.roles.includes("panitia")) return "panitia";
  return "peserta";
}

/** Questions to start from, each answerable from what that role can see (texts in i18n/id/tanya.ts). */
export const TANYA_STARTERS: Record<TanyaRole, readonly MessageKey[]> = {
  peserta: ["tanya.start.me", "tanya.start.gather", "tanya.start.group", "tanya.start.table"],
  panitia: ["tanya.start.running", "tanya.start.attention", "tanya.start.gather", "tanya.start.checkIn"],
  bod: ["tanya.start.survey", "tanya.start.mbti", "tanya.start.attendance", "tanya.start.standings"],
  navigator: ["tanya.start.today", "tanya.start.notes", ...(CONTACTS_VISIBLE ? ["tanya.start.pic" as const] : []), "tanya.start.gather"],
};

/** What goes with the next question: the last 2 turns on screen, oldest first. */
export const historyFor = (turns: readonly TanyaTurn[]): TanyaTurn[] =>
  turns.slice(-TANYA_HISTORY_ITEMS).map(({ role, text }) => ({ role, text: text.slice(0, TANYA_TURN_MAX) }));
