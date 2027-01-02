import type { MissionScope } from "./types";

/*
 * "Persetujuan Misi" in the app (Panitia, Game dan misi): the mission photos waiting for a person, the same
 * queue as Admin WAM, Misi, Tinjauan. JSON-safe; names are full names (panitia only).
 */
export type MisiReviewItem = {
  /** The completion's id. */
  id: string;
  scope: MissionScope;
  title: string;
  points: number;
  person: string;
  /** "" while the person is in no kelompok. */
  group: string;
  submittedAt: string;
  hasPhoto: boolean;
  tagged: string[];
  /** The mission's TNC, one line each. */
  rules: string[];
  /** Why the automatic check left it to a person ("AI ragu: …"); "" when it has nothing to say. */
  note: string;
};

/** Why a mission photo is refused: the participant reads the sentence and may send again. */
export const MISI_REJECT_REASONS = [
  "Foto belum sesuai dengan misinya.",
  "Foto kurang jelas. Ambil ulang di tempat terang.",
  "Orang di foto belum lengkap.",
] as const;
