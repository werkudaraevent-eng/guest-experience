import type { ConsoleTone } from "@/components/console/types";
import type { PhotographerStatus } from "./types";

/** A photographer's link state in the admin's words (standar-admin §2: always the same word and colour). */
export const photographerStatusWords: Record<PhotographerStatus, string> = { aktif: "Aktif", kedaluwarsa: "Kedaluwarsa", dicabut: "Dicabut" };
export const photographerStatusTone: Record<PhotographerStatus, ConsoleTone> = { aktif: "ok", kedaluwarsa: "warn", dicabut: "neutral" };
