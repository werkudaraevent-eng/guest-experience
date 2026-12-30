import "server-only";
import { answerLevel, type AnswerValue, type QForm } from "@/lib/pra-wam/questionnaire";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { listPeople } from "./appraisal";
import { cardsMissing, catalogOf, columnsFor, viewOf, withFigures, type CardView, type PersonCardRow } from "./cards";
import { answerLines } from "./hr-lock";
import { formContent, questionnaireMissing } from "./questionnaire";

/*
 * Rekan (stage 3): the cards of everyone who finished the questionnaire, and each person's profile
 * for colleagues, made only of answers marked `rekan` ("Rekan bisa lihat ini"). Trial cards from
 * the draft never show. Nothing marked for panitia, HR or anonymous ever leaves here.
 */

export type GalleryEntry = { employeeId: string; name: string; department: string; card: CardView };
export type Gallery = { entries: GalleryEntry[]; ready: boolean };

/** Every numbered card of the form, in number order, with whose it is. */
export async function galleryOf(form: Pick<QForm, "id">): Promise<Gallery> {
  const catalog = await catalogOf(form.id);
  if (!catalog) return { entries: [], ready: false };
  const rows: PersonCardRow[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await createPrivilegedClient().from("cq_person_cards").select(columnsFor(catalog))
      .eq("form_id", form.id).eq("trial", false).order("serial").range(from, from + page - 1);
    if (error) { if (cardsMissing(error)) return { entries: [], ready: false }; databaseError(error); }
    rows.push(...((data ?? []) as unknown as PersonCardRow[]));
    if ((data?.length ?? 0) < page) break;
  }
  const people = new Map((await listPeople()).map(person => [person.id, person]));
  // Cards from before the figures get theirs here too, so the gallery shows one kind of card.
  const shown = await withFigures(form, rows, catalog).catch(() => rows);
  const entries = shown.flatMap(row => {
    const person = people.get(row.employee_id);
    const card = viewOf(row, catalog);
    // Someone no longer in Data karyawan (or no longer active) is not shown to colleagues.
    return person?.active && card ? [{ employeeId: row.employee_id, name: person.name, department: person.department, card }] : [];
  });
  return { entries, ready: true };
}

/** Whether this person has a numbered card: they finished, and may see their colleagues' cards. */
export async function hasNumberedCard(form: Pick<QForm, "id">, employeeId: string): Promise<boolean> {
  const { data, error } = await createPrivilegedClient().from("cq_person_cards").select("serial")
    .eq("form_id", form.id).eq("employee_id", employeeId).eq("trial", false).maybeSingle();
  if (error) { if (cardsMissing(error)) return false; databaseError(error); }
  return !!data;
}

export type ColleagueAnswer = { key: string; prompt: string; lines: string[] };
export type ColleagueProfile = { person: { id: string; name: string; department: string }; card: CardView; answers: ColleagueAnswer[] };

/** One colleague's card and their answers marked `rekan`, in the questionnaire's order; null without a numbered card. */
export async function colleagueOf(form: Pick<QForm, "id">, employeeId: string): Promise<ColleagueProfile | null> {
  const [people, catalog] = await Promise.all([listPeople(), catalogOf(form.id)]);
  if (!catalog) return null;
  const row = await createPrivilegedClient().from("cq_person_cards").select(columnsFor(catalog)).eq("form_id", form.id).eq("employee_id", employeeId).eq("trial", false).maybeSingle();
  if (row.error) { if (cardsMissing(row.error)) return null; databaseError(row.error); }
  const person = people.find(item => item.id === employeeId);
  const [given] = row.data ? await withFigures(form, [row.data as unknown as PersonCardRow], catalog).catch(() => [row.data as unknown as PersonCardRow]) : [];
  const card = given ? viewOf(given, catalog) : null;
  if (!person?.active || !card) return null;

  const { sections, questions } = await formContent(form.id);
  const shown = new Map(sections.filter(section => !section.hidden && !section.anonymous).map(section => [section.id, section]));
  const asked = questions.filter(question => question.visibility === "rekan" && !question.hidden && question.kind !== "consent" && shown.has(question.sectionId))
    .sort((a, b) => (shown.get(a.sectionId)!.sort - shown.get(b.sectionId)!.sort) || a.sort - b.sort);
  const { data, error } = asked.length
    ? await createPrivilegedClient().from("cq_answers").select("*").eq("form_id", form.id).eq("employee_id", employeeId).in("question_id", asked.map(question => question.id))
    : { data: [], error: null };
  if (error) { if (questionnaireMissing(error)) return { person: { id: person.id, name: person.name, department: person.department }, card, answers: [] }; databaseError(error); }
  // "*": read_level comes along once migration 202611050002 is in, and nothing breaks before it.
  // An answer given under a stricter level than "rekan" (the question was widened later) stays out.
  const levelOf = new Map(asked.map(question => [question.id, question.visibility]));
  const values = new Map(((data ?? []) as { question_id: string; value: AnswerValue; read_level?: string | null }[])
    .filter(item => answerLevel(levelOf.get(item.question_id) ?? "rekan", item.read_level) === "rekan")
    .map(item => [item.question_id, item.value]));
  const names = new Map(people.map(item => [item.id, item.name]));
  const answers = asked.flatMap(question => {
    const value = values.get(question.id);
    const lines = value === undefined ? [] : answerLines(question.kind, value, names).map(line => line.trim()).filter(Boolean);
    return lines.length ? [{ key: question.key, prompt: question.prompt, lines }] : [];
  });
  return { person: { id: person.id, name: person.name, department: person.department }, card, answers };
}

/**
 * One person's answers to `keys` for someone the owner let see them although they are marked for panitia or HR (WAM 2026: the
 * roommate, src/lib/main-wam/sekamar.ts). The caller checks who is asking. Rahasia and anonymous answers never come out, nor
 * what someone wrote outside the question's own choices; a question hidden in Admin gives nothing.
 */
export async function choicesOf(form: Pick<QForm, "id">, employeeId: string, keys: readonly string[]): Promise<{ key: string; lines: string[] }[]> {
  const { sections, questions } = await formContent(form.id);
  const shown = new Set(sections.filter(section => !section.hidden && !section.anonymous).map(section => section.id));
  const open = (level: string) => level !== "hronly" && level !== "anon";
  const asked = questions.filter(question => keys.includes(question.key) && (question.kind === "single" || question.kind === "multi") && open(question.visibility) && !question.hidden && shown.has(question.sectionId));
  if (!asked.length) return [];
  const { data, error } = await createPrivilegedClient().from("cq_answers").select("*").eq("form_id", form.id).eq("employee_id", employeeId).in("question_id", asked.map(question => question.id));
  if (error) { if (questionnaireMissing(error)) return []; databaseError(error); }
  const rows = (data ?? []) as { question_id: string; value: AnswerValue; read_level?: string | null }[];
  return asked.flatMap(question => {
    const row = rows.find(item => item.question_id === question.id);
    if (!row || !open(answerLevel(question.visibility, row.read_level))) return [];
    const lines = answerLines(question.kind, row.value, new Map()).map(line => line.trim()).filter(line => question.options.includes(line));
    return lines.length ? [{ key: question.key, lines }] : [];
  });
}

/** The answers worth opening a conversation with, best first (question keys of the questionnaire). */
export const STARTER_KEYS = ["18", "17", "22", "E7", "21b", "37", "q2p09mu"];
/** Short labels for them: the full questions read oddly alone ("Lebih spesifiknya? ..."). A key not listed uses its question. */
const STARTER_LABELS: Record<string, string> = {
  "18": "Topik yang bikin betah ngobrol", "17": "Suka dilakukan di luar kerja", "20": "Posisi nyaman di acara kelompok", "21": "Aktivitas bareng favorit", "22": "Hal yang jarang diketahui orang kantor",
  E7: "Keahlian yang belum banyak diketahui", "21b": "Makanan dan camilan favorit", "37": "Musik yang bikin semangat", q2p09mu: "Lagu untuk diputar di WAM",
};

/**
 * Conversation starters for several people at once: up to `limit` of each person's answers marked `rekan`
 * (the same ones their profile for colleagues shows), picked by `keys` order. Only people with a numbered
 * card get any; nothing marked for panitia, HR or anonymous is read, and an answer given under a stricter
 * level than `rekan` stays out. One read for everyone, so a room of thirty is not thirty profiles.
 */
export async function startersOf(form: Pick<QForm, "id">, employeeIds: string[], names: Map<string, string>, limit = 2, keys: string[] = STARTER_KEYS): Promise<Map<string, { label: string; lines: string[] }[]>> {
  const out = new Map<string, { label: string; lines: string[] }[]>();
  if (!employeeIds.length) return out;
  const client = createPrivilegedClient();
  const { sections, questions } = await formContent(form.id);
  const shown = new Set(sections.filter(section => !section.hidden && !section.anonymous).map(section => section.id));
  const asked = keys.flatMap((key, rank) => questions.filter(question => question.key === key && question.visibility === "rekan" && !question.hidden && question.kind !== "consent" && shown.has(question.sectionId)).map(question => ({ question, rank })));
  if (!asked.length) return out;
  const finished = await client.from("cq_person_cards").select("employee_id").eq("form_id", form.id).eq("trial", false).in("employee_id", employeeIds);
  if (finished.error) { if (cardsMissing(finished.error)) return out; databaseError(finished.error); }
  const done = new Set((finished.data ?? []).map(row => row.employee_id as string));
  const ids = employeeIds.filter(id => done.has(id));
  if (!ids.length) return out;
  const { data, error } = await client.from("cq_answers").select("*").eq("form_id", form.id).in("employee_id", ids).in("question_id", asked.map(item => item.question.id));
  if (error) { if (questionnaireMissing(error)) return out; databaseError(error); }
  const byId = new Map(asked.map(item => [item.question.id, item]));
  const found = new Map<string, { rank: number; label: string; lines: string[] }[]>();
  for (const row of (data ?? []) as { employee_id: string; question_id: string; value: AnswerValue; read_level?: string | null }[]) {
    const item = byId.get(row.question_id);
    if (!item || answerLevel(item.question.visibility, row.read_level) !== "rekan") continue;
    const lines = answerLines(item.question.kind, row.value, names).map(line => line.trim()).filter(Boolean);
    if (lines.length) found.set(row.employee_id, [...(found.get(row.employee_id) ?? []), { rank: item.rank, label: STARTER_LABELS[item.question.key] ?? item.question.prompt, lines }]);
  }
  for (const [id, list] of found) out.set(id, list.sort((a, b) => a.rank - b.rank).slice(0, limit).map(({ label, lines }) => ({ label, lines })));
  return out;
}
