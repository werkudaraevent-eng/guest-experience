import { describe, expect, it, vi } from "vitest";

/*
 * Peserta & MBTI's reader against a stand-in database: kuesioner answers become readable text
 * (people by name, choices joined, "Tidak ada" left out), grouped for rooms, kelompok and
 * logistics; roommates who chose each other are named; health questions are never asked for.
 */
type Call = { table: string; filters: [string, unknown][] };
const db = vi.hoisted(() => ({ calls: [] as Call[], tables: {} as Record<string, unknown> }));

function builder(table: string) {
  const call: Call = { table, filters: [] };
  const chain: Record<string, unknown> = {};
  for (const name of ["select", "order", "limit", "not"]) chain[name] = () => chain;
  for (const name of ["eq", "in"]) chain[name] = (column: string, value: unknown) => { call.filters.push([`${name}:${column}`, value]); return chain; };
  chain.maybeSingle = () => { call.filters.push(["maybeSingle", true]); return chain; };
  chain.then = (resolve: (value: unknown) => void) => {
    db.calls.push(call);
    const data = db.tables[table] ?? [];
    resolve({ data: call.filters.some(([name]) => name === "maybeSingle") ? (Array.isArray(data) ? data[0] ?? null : data) : data, error: null });
  };
  return chain;
}
vi.mock("@/lib/server/supabase/admin", () => ({ createPrivilegedClient: () => ({ from: builder }) }));

const { answerText, loadAdminParticipants, ARRANGEMENT_QUESTIONS } = await import("./admin-participants");

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("answerText", () => {
  const names = new Map([[id(1), "Orang Satu"]]);
  it("names people, joins choices and drops empty answers", () => {
    expect(answerText([id(1), "Orang Luar"], names)).toBe("Orang Satu, Orang Luar");
    expect(answerText(["Gampang terbangun", "Mendengkur"], names)).toBe("Gampang terbangun, Mendengkur");
    expect(answerText("Tidak ada", names)).toBe("");
    expect(answerText(["-"], names)).toBe("");
    expect(answerText(null, names)).toBe("");
  });
});

describe("loadAdminParticipants", () => {
  it("adds the arrangement answers, kaos, makanan and mutual roommates", async () => {
    const question = (key: string) => ({ id: `q-${key}`, key });
    db.tables = {
      employees: [
        { id: id(1), full_name: "Orang Satu", department: "CoE", position: "Staff" },
        { id: id(2), full_name: "Orang Dua", department: "Finance", position: "Head of Finance" },
      ],
      cq_forms: [{ id: "form" }],
      cq_progress: [{ employee_id: id(1) }],
      cq_questions: ["33", "9", "13", "34", "14", "14c", "38"].map(question),
      cq_answers: [
        { employee_id: id(1), question_id: "q-33", value: "Laki-laki" },
        { employee_id: id(1), question_id: "q-9", value: ["Mendengkur"] },
        { employee_id: id(1), question_id: "q-13", value: [id(2)] },
        { employee_id: id(2), question_id: "q-13", value: [id(1)] },
        { employee_id: id(1), question_id: "q-34", value: ["Eksekutor"] },
        { employee_id: id(1), question_id: "q-14", value: ["Ada makanan yang kuhindari"] },
        { employee_id: id(1), question_id: "q-14c", value: "Udang" },
        { employee_id: id(1), question_id: "q-38", value: "L" },
      ],
    };
    db.calls = [];
    const [one, two] = await loadAdminParticipants();

    expect(one).toMatchObject({ questionnaireDone: true, shirtSize: "L", dietNote: "Ada makanan yang kuhindari. Udang", role: "Peserta" });
    expect(one.answers).toEqual(expect.arrayContaining([
      { question: "Kamar untuk", answer: "Laki-laki", group: "Kamar" },
      { question: "Kebiasaan tidur", answer: "Mendengkur", group: "Kamar" },
      { question: "Rekan yang nyaman jadi teman sekamar", answer: "Orang Dua", group: "Kamar" },
      { question: "Saling memilih sebagai teman sekamar", answer: "Orang Dua", group: "Kamar" },
      { question: "Peran yang biasa diambil di tim", answer: "Eksekutor", group: "Kelompok & tempat duduk" },
    ]));
    expect(one.answers.some(answer => answer.question === "Kebutuhan atau batasan makanan")).toBe(false);
    expect(two).toMatchObject({ role: "HOD", questionnaireDone: false, shirtSize: null });

    const asked = db.calls.find(call => call.table === "cq_questions")?.filters.find(([name]) => name === "in:key")?.[1] as string[];
    expect(asked).toEqual(ARRANGEMENT_QUESTIONS.map(q => q.key));
    for (const secret of ["16", "19", "5", "5b"]) expect(asked).not.toContain(secret);
  });
});
