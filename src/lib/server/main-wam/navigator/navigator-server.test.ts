import { beforeEach, describe, expect, it, vi } from "vitest";
import { callsOf, fake, newRequest, type Query } from "../fake-db.test-helper";

vi.mock("../../supabase/admin", async () => (await import("../fake-db.test-helper")).supabaseMock());
vi.mock("react", async original => (await import("../fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../../pra-wam/questionnaire", () => ({
  currentForm: async () => (formThere ? { id: FORM } : null),
  questionnaireMissing: (error: { code?: string }) => ["42P01", "PGRST205"].includes(error.code ?? ""),
}));
vi.mock("../people", () => ({
  mainWamAttendees: async () => [ANI, BUDI, CITRA, NAV],
  mainWamPeople: async () => new Map([
    [ANI, { id: ANI, name: "Ani Contoh", department: "Finance", active: true, photo: null }],
    [BUDI, { id: BUDI, name: "Budi Contoh", department: "Creative", active: true, photo: "/p/budi.jpg" }],
    [CITRA, { id: CITRA, name: "Citra Contoh", department: "Event", active: true, photo: null }],
    [NAV, { id: NAV, name: "Navi Contoh", department: "Event", active: true, photo: null }],
  ]),
}));

const { loadSnacks } = await import("./snacks");
const { readNavigatorNote, saveNavigatorNote } = await import("./notes");

/* Cemilan peserta reads ONLY questionnaire keys 21b and 21c; Catatanku keeps one note per person and session. */

const FORM = "f0000000-0000-4000-8000-000000000001";
const SECTION = "50000000-0000-4000-8000-000000000001";
const Q21B = "90000000-0000-4000-8000-00000000021b";
const Q21C = "90000000-0000-4000-8000-00000000021c";
const Q14 = "90000000-0000-4000-8000-000000000014";
const ANI = "a0000000-0000-4000-8000-000000000001";
const BUDI = "a0000000-0000-4000-8000-000000000002";
const CITRA = "a0000000-0000-4000-8000-000000000003";
const NAV = "a0000000-0000-4000-8000-000000000004";
const PHOBIA = "Contoh jawaban rahasia ketinggian";
let formThere = true;

/** What the database would answer; it also holds a phobia question and answer, which must never come out. */
function answer(query: Query) {
  switch (query.table) {
    case "cq_questions": return { data: [
      { id: Q21B, key: "21b", options: [], section_id: SECTION, hidden: false },
      { id: Q21C, key: "21c", options: ["Kopi", "Teh", "Buah potong"], section_id: SECTION, hidden: false },
      { id: Q14, key: "14", options: [], section_id: SECTION, hidden: false },
    ] };
    case "cq_sections": return { data: [{ id: SECTION, anonymous: false }] };
    case "employees": return { data: [{ id: NAV, position: "Intern" }, { id: ANI, position: "Finance Staff" }, { id: BUDI, position: "Internal Audit" }] };
    case "cq_answers": return { data: [
      { employee_id: ANI, question_id: Q21B, value: "Contoh: martabak manis" },
      { employee_id: ANI, question_id: Q21C, value: ["Kopi", "Buah potong"] },
      { employee_id: BUDI, question_id: Q21C, value: ["Kopi"] },
      { employee_id: BUDI, question_id: Q14, value: PHOBIA },
      { employee_id: NAV, question_id: Q21C, value: ["Teh"] },
    ] };
    default: return { data: [] };
  }
}

beforeEach(() => { newRequest(false); fake.answer = answer; formThere = true; });

describe("Cemilan peserta on the server", () => {
  it("asks the database for questions 21b and 21c only, and answers only of those two questions", async () => {
    await loadSnacks();
    const tables = fake.queries.map(query => query.table);
    expect(new Set(tables)).toEqual(new Set(["cq_questions", "cq_sections", "employees", "cq_answers"]));
    const questions = fake.queries.find(query => query.table === "cq_questions")!;
    expect(callsOf(questions, "in")).toEqual([["key", ["21b", "21c"]]]);
    expect(callsOf(questions, "eq")).toEqual([["form_id", FORM]]);
    const answers = fake.queries.find(query => query.table === "cq_answers")!;
    expect(callsOf(answers, "select")).toEqual([["employee_id,question_id,value"]]);
    expect(callsOf(answers, "in")).toEqual([["question_id", [Q21B, Q21C]], ["employee_id", [ANI, BUDI, CITRA]]]);
    // Nothing reads every column of anything.
    for (const query of fake.queries) for (const [columns] of callsOf(query, "select")) expect(columns).not.toContain("*");
  });

  it("returns 21b and 21c per participant, never another answer, and leaves the Navigators out", async () => {
    const view = await loadSnacks();
    expect(JSON.stringify(view)).not.toContain(PHOBIA);
    expect(view).toEqual({
      state: "ok", participants: 3, answered: 2, pickers: 2,
      tally: [{ option: "Kopi", count: 2 }, { option: "Buah potong", count: 1 }, { option: "Teh", count: 0 }],
      people: [
        { id: ANI, name: "Ani Contoh", department: "Finance", photo: null, favourite: "Contoh: martabak manis", picks: ["Kopi", "Buah potong"] },
        { id: BUDI, name: "Budi Contoh", department: "Creative", photo: "/p/budi.jpg", favourite: "", picks: ["Kopi"] },
        { id: CITRA, name: "Citra Contoh", department: "Event", photo: null, favourite: "", picks: [] },
      ],
    });
  });

  it("waits without a questionnaire or before its tables, and fails soft on any other error", async () => {
    formThere = false;
    expect(await loadSnacks()).toEqual({ state: "waiting" });
    expect(fake.queries).toEqual([]);
    formThere = true;
    fake.answer = query => (query.table === "cq_questions" ? { data: null, error: { code: "42P01" } } : answer(query));
    expect(await loadSnacks()).toEqual({ state: "waiting" });
    fake.answer = query => (query.table === "cq_answers" ? { data: null, error: { code: "XX000", message: "boom" } } : answer(query));
    expect(await loadSnacks()).toEqual({ state: "failed" });
  });

  it("skips a snack question that sits in an anonymous section", async () => {
    fake.answer = query => (query.table === "cq_sections" ? { data: [{ id: SECTION, anonymous: true }] } : answer(query));
    expect(await loadSnacks()).toEqual({ state: "waiting" });
    expect(fake.queries.some(query => query.table === "cq_answers")).toBe(false);
  });
});

describe("Catatanku on the server", () => {
  const SESSION = "33333333-3333-4333-8333-333333333333";

  it("reads only the person's own row, and is waiting before the migration", async () => {
    fake.answer = () => ({ data: [{ body: "Cek meja", updated_at: "2027-01-05T10:00:00.000Z" }] });
    expect(await readNavigatorNote(ANI, SESSION)).toEqual({ state: "ready", body: "Cek meja", updatedAt: "2027-01-05T10:00:00.000Z" });
    expect(callsOf(fake.queries[0], "eq")).toEqual([["employee_id", ANI], ["session_id", SESSION]]);
    fake.answer = () => ({ data: null, error: { code: "42P01", message: "relation mw_navigator_notes does not exist" } });
    expect(await readNavigatorNote(ANI, SESSION)).toEqual({ state: "waiting" });
    fake.answer = () => ({ data: null, error: { code: "XX000", message: "boom" } });
    expect(await readNavigatorNote(ANI, SESSION)).toEqual({ state: "failed" });
  });

  it("upserts the note, clears it when blank, and says 503 before the migration and 404 for an unknown session", async () => {
    const now = new Date("2027-01-05T10:00:00.000Z");
    expect(await saveNavigatorNote(ANI, SESSION, "Bawa kantong sampah", now)).toEqual({ body: "Bawa kantong sampah", updatedAt: now.toISOString() });
    expect(callsOf(fake.queries[0], "upsert")).toEqual([[{ employee_id: ANI, session_id: SESSION, body: "Bawa kantong sampah", updated_at: now.toISOString() }, { onConflict: "employee_id,session_id" }]]);
    newRequest(false);
    expect(await saveNavigatorNote(ANI, SESSION, "   ", now)).toEqual({ body: "", updatedAt: null });
    expect(callsOf(fake.queries[0], "delete")).toHaveLength(1);
    expect(callsOf(fake.queries[0], "eq")).toEqual([["employee_id", ANI], ["session_id", SESSION]]);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    fake.answer = () => ({ data: null, error: { code: "PGRST205", message: "Could not find the table 'public.mw_navigator_notes'" } });
    await expect(saveNavigatorNote(ANI, SESSION, "x", now)).rejects.toMatchObject({ status: 503 });
    fake.answer = () => ({ data: null, error: { code: "23503", message: "fk" } });
    await expect(saveNavigatorNote(ANI, SESSION, "x", now)).rejects.toMatchObject({ status: 404 });
  });
});
