import { isPublishedAnswer } from "../teman";

/*
 * Profil teman sekamar (Kamar, L01): what a roommate's sheet shows. Their MBTI type, and only answers
 * marked `rekan` ("Rekan bisa lihat ini"), which colleagueOf already filters, to the questions listed in
 * ../teman.ts; nothing else ever reaches here. Pure: shared by the server, the screen and the previews.
 */

export type RoommateAnswer = { key: string; prompt: string; lines: string[] };
export type RoommateView = {
  person: { id: string; name: string; department: string; photo: string | null };
  /** HR's MBTI type (pw_person_mbti); null when there is none. Shown with or without the questionnaire. */
  mbti: string | null;
  /** The tokoh card in one line each (name, kind, tier); null without a card. */
  card: { name: string; kind: string; tier: string } | null;
  answers: RoommateAnswer[];
  /** False: they have not filled the questionnaire (or it is not there yet): the sheet says so. */
  filled: boolean;
};

/** The answers a roommate sheet shows, in the questionnaire's order: only the published questions. */
export function roommateAnswers(answers: readonly RoommateAnswer[]): RoommateAnswer[] {
  // Rebuilt field by field: nothing else an answer might carry goes out.
  return answers.filter(answer => isPublishedAnswer(answer.key) && answer.lines.length > 0)
    .map(answer => ({ key: answer.key, prompt: answer.prompt, lines: [...answer.lines] }));
}
