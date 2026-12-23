import "server-only";
import { isNavigatorPosition } from "@/lib/main-wam/navigator";
import { SNACK_KEYS, SNACK_PICKS_KEY, SNACK_TEXT_KEY, tallySnacks, type SnackPerson, type SnacksView } from "@/lib/main-wam/navigator-cemilan";
import { createPrivilegedClient } from "../../supabase/admin";
import { currentForm, questionnaireMissing } from "../../pra-wam/questionnaire";
import { mainWamAttendees, mainWamPeople } from "../people";

/*
 * Cemilan peserta (Navigator WAM, 23 Dec 2026): what the participants like to snack on, from the Pra WAM
 * questionnaire. PRIVACY: only the questions with key 21b and 21c are looked up (by key, in the query itself), and
 * answers are read only for those question ids, three columns, nothing else. No other answer of the questionnaire
 * (allergies 14, phobia, health 16, topics to avoid 19, diet, sleep, contacts, anonymous sections) is ever read
 * here, so none can reach the page. Participants: the event's people (every active WAM account but BOD) minus the
 * Navigators themselves. Never throws: no questionnaire is `waiting`, any failure `failed`.
 */

type QuestionRow = { id: string; key: string; options: unknown; section_id: string; hidden: boolean | null };
type AnswerRow = { employee_id: string; question_id: string; value: unknown };

const db = () => createPrivilegedClient();
const PAGE = 1000;

/** Active employees whose position is an internship (Navigator WAM): not counted as participants here. */
async function navigatorIds(): Promise<Set<string>> {
  const { data, error } = await db().from("employees").select("id,position").eq("active", true).limit(2000);
  if (error) throw error;
  return new Set(((data ?? []) as { id: string; position: string | null }[]).filter(row => isNavigatorPosition(row.position)).map(row => row.id));
}

const textOf = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const picksOf = (value: unknown) => (Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === "string").map(item => item.trim()).filter(Boolean))] : []);
const optionsOf = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && !!item.trim()) : []);

export async function loadSnacks(): Promise<SnacksView> {
  try {
    const form = await currentForm();
    if (!form) return { state: "waiting" };
    const client = db();
    const asked = await client.from("cq_questions").select("id,key,options,section_id,hidden").eq("form_id", form.id).in("key", [...SNACK_KEYS]);
    if (asked.error) return questionnaireMissing(asked.error) ? { state: "waiting" } : { state: "failed" };
    let questions = ((asked.data ?? []) as QuestionRow[]).filter(row => !row.hidden && (SNACK_KEYS as readonly string[]).includes(row.key));
    // A question in an anonymous section is never tied to a name.
    if (questions.length) {
      const sections = await client.from("cq_sections").select("id,anonymous").in("id", [...new Set(questions.map(row => row.section_id))]);
      if (sections.error) return { state: "failed" };
      const anonymous = new Set(((sections.data ?? []) as { id: string; anonymous: boolean | null }[]).filter(row => row.anonymous).map(row => row.id));
      questions = questions.filter(row => !anonymous.has(row.section_id));
    }
    if (!questions.length) return { state: "waiting" };
    const textId = questions.find(row => row.key === SNACK_TEXT_KEY)?.id ?? null;
    const picksQuestion = questions.find(row => row.key === SNACK_PICKS_KEY) ?? null;

    const [attendees, people, navigators] = await Promise.all([mainWamAttendees(), mainWamPeople(), navigatorIds()]);
    const ids = attendees.filter(id => !navigators.has(id) && people.get(id)?.active);
    const answers: AnswerRow[] = [];
    if (ids.length) {
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await client.from("cq_answers").select("employee_id,question_id,value").eq("form_id", form.id)
          .in("question_id", questions.map(row => row.id)).in("employee_id", ids).order("employee_id").order("question_id").range(from, from + PAGE - 1);
        if (error) return questionnaireMissing(error) ? { state: "waiting" } : { state: "failed" };
        answers.push(...((data ?? []) as AnswerRow[]));
        if ((data?.length ?? 0) < PAGE) break;
      }
    }

    const byPerson = new Map<string, { favourite: string; picks: string[] }>();
    for (const row of answers) {
      const own = byPerson.get(row.employee_id) ?? { favourite: "", picks: [] };
      if (row.question_id === textId) own.favourite = textOf(row.value);
      else if (row.question_id === picksQuestion?.id) own.picks = picksOf(row.value);
      byPerson.set(row.employee_id, own);
    }
    const list: SnackPerson[] = ids.map(id => {
      const person = people.get(id)!;
      const own = byPerson.get(id) ?? { favourite: "", picks: [] };
      return { id, name: person.name, department: person.department, photo: person.photo ?? null, favourite: own.favourite, picks: own.picks };
    }).sort((a, b) => a.name.localeCompare(b.name, "id"));
    return {
      state: "ok",
      participants: list.length,
      answered: list.filter(person => person.favourite || person.picks.length).length,
      pickers: list.filter(person => person.picks.length).length,
      tally: picksQuestion ? tallySnacks(optionsOf(picksQuestion.options), list) : [],
      people: list,
    };
  } catch { return { state: "failed" }; }
}
