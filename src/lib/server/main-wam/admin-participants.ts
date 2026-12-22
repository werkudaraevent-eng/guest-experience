import "server-only";
import type { AdminParticipantRow, QuestionnaireAnswerEntry } from "@/lib/main-wam/admin/sample-admin-v2";
import { createPrivilegedClient } from "@/lib/server/supabase/admin";

/*
 * Peserta & MBTI (Admin WAM): every active employee with their kelompok (mw_groups), MBTI
 * (pw_person_mbti), whether they finished the Pra WAM kuesioner (cq_progress.completed_at), and
 * the kuesioner answers that help arrange the event: rooms, kelompok and seating, logistics.
 * Health and medication (16), topics to avoid (19), phone numbers and emergency contacts, and the
 * anonymous answers are never read here. One failing read leaves that part empty instead of
 * falling back to sample people.
 */

type Employee = { id: string; full_name: string; department: string | null; position: string | null };

/** The role label from the job title: Chief Executive/Director BOD, General Manager GM, Head of/Chief of Staff/Manager HOD. */
export function roleOfPosition(position: string | null | undefined): AdminParticipantRow["role"] {
  const p = (position ?? "").toLowerCase();
  if (p === "intern" || p.startsWith("intern ")) return "Intern";
  if (p.includes("chief executive") || /\bdirector\b/.test(p)) return "BOD";
  if (p.includes("general manager")) return "GM";
  if (p.startsWith("head of") || p.includes("chief of staff") || /\bmanager\b/.test(p)) return "HOD";
  return "Peserta";
}

export const ANSWER_GROUPS = ["Kamar", "Kelompok & tempat duduk", "Logistik"] as const;

/** The kuesioner questions shown, by key, with their short label and where they help. */
export const ARRANGEMENT_QUESTIONS: readonly { key: string; label: string; group: (typeof ANSWER_GROUPS)[number] }[] = [
  { key: "33", label: "Kamar untuk", group: "Kamar" },
  { key: "7", label: "Jam tidur", group: "Kamar" },
  { key: "8", label: "Jam bangun", group: "Kamar" },
  { key: "9", label: "Kebiasaan tidur", group: "Kamar" },
  { key: "10", label: "AC yang nyaman", group: "Kamar" },
  { key: "11", label: "Soal rokok", group: "Kamar" },
  { key: "12", label: "Mau sekamar dengan", group: "Kamar" },
  { key: "13", label: "Rekan yang nyaman jadi teman sekamar", group: "Kamar" },
  { key: "20", label: "Posisi nyaman di acara kelompok", group: "Kelompok & tempat duduk" },
  { key: "34", label: "Peran yang biasa diambil di tim", group: "Kelompok & tempat duduk" },
  { key: "23", label: "Ingin kenal lebih dekat", group: "Kelompok & tempat duduk" },
  { key: "35", label: "Kesiapan aktivitas fisik", group: "Kelompok & tempat duduk" },
  { key: "36", label: "Aktivitas yang tidak nyaman", group: "Kelompok & tempat duduk" },
  { key: "E4", label: "Cara nyaman berpendapat di meeting", group: "Kelompok & tempat duduk" },
  { key: "14", label: "Kebutuhan atau batasan makanan", group: "Logistik" },
  { key: "14c", label: "Makanan yang dihindari", group: "Logistik" },
  { key: "14b", label: "Hal yang sebaiknya tidak ada di dekatnya", group: "Logistik" },
  { key: "14d", label: "Kebutuhan khusus selama kegiatan", group: "Logistik" },
  { key: "15", label: "Kebutuhan ibadah", group: "Logistik" },
  { key: "38", label: "Ukuran kaos", group: "Logistik" },
  { key: "32", label: "Catatan lain supaya nyaman", group: "Logistik" },
];

const EMPTY = new Set(["", "tidak ada", "-", "tidak", "none"]);

/** An answer as text: names for people, choices joined, nothing for an empty or "Tidak ada" answer. */
export function answerText(value: unknown, names: ReadonlyMap<string, string>): string {
  const one = (item: unknown): string => {
    if (typeof item === "string") return names.get(item) ?? item.trim();
    if (typeof item === "number") return String(item);
    if (typeof item === "boolean") return item ? "Ya" : "Tidak";
    if (item && typeof item === "object") {
      const record = item as Record<string, unknown>;
      return one(record.label ?? record.value ?? record.text ?? record.other ?? "");
    }
    return "";
  };
  const parts = (Array.isArray(value) ? value : [value]).map(one).map(text => text.trim()).filter(Boolean);
  const text = parts.join(", ");
  return EMPTY.has(text.toLowerCase()) ? "" : text;
}

type AnswerRow = { employee_id: string; question_id: string; value: unknown };

export async function loadAdminParticipants(): Promise<AdminParticipantRow[]> {
  const db = createPrivilegedClient();
  const [empRes, mbtiRes, grpRes, memRes, formRes, allRes] = await Promise.all([
    db.from("employees").select("id,full_name,department,position").eq("active", true).order("full_name").limit(500),
    db.from("pw_person_mbti").select("employee_id,mbti"),
    db.from("mw_groups").select("id,name"),
    db.from("mw_group_members").select("employee_id,group_id"),
    db.from("cq_forms").select("id").eq("slug", "kuesioner").maybeSingle(),
    db.from("employees").select("id,full_name").limit(2000),
  ]);
  if (empRes.error) throw empRes.error;
  const employees = (empRes.data ?? []) as Employee[];
  const formId = (formRes.data as { id: string } | null)?.id;

  const [doneRes, questionRes] = formId
    ? await Promise.all([
        db.from("cq_progress").select("employee_id").eq("form_id", formId).not("completed_at", "is", null),
        db.from("cq_questions").select("id,key").eq("form_id", formId).in("key", ARRANGEMENT_QUESTIONS.map(q => q.key)),
      ])
    : [{ data: [] }, { data: [] }];
  const questionKey = new Map(((questionRes.data ?? []) as { id: string; key: string }[]).map(q => [q.id, q.key]));
  const answerRes = formId && questionKey.size
    ? await db.from("cq_answers").select("employee_id,question_id,value").eq("form_id", formId).in("question_id", [...questionKey.keys()]).limit(10_000)
    : { data: [] };

  const done = new Set(((doneRes.data ?? []) as { employee_id: string }[]).map(r => r.employee_id));
  const mbti = new Map(((mbtiRes.data ?? []) as { employee_id: string; mbti: string }[]).map(r => [r.employee_id, r.mbti]));
  const groupName = new Map(((grpRes.data ?? []) as { id: string; name: string }[]).map(r => [r.id, r.name]));
  const groupOf = new Map(((memRes.data ?? []) as { employee_id: string; group_id: string }[]).map(r => [r.employee_id, groupName.get(r.group_id) ?? null]));

  // Names for "person" answers (people picked by id), including people no longer active.
  const names = new Map([...((allRes.data ?? []) as { id: string; full_name: string }[]), ...employees].map(emp => [emp.id, emp.full_name]));
  const byPerson = new Map<string, Map<string, unknown>>();
  for (const row of (answerRes.data ?? []) as AnswerRow[]) {
    const key = questionKey.get(row.question_id);
    if (!key) continue;
    const own = byPerson.get(row.employee_id) ?? new Map<string, unknown>();
    own.set(key, row.value);
    byPerson.set(row.employee_id, own);
  }
  const roommates = (id: string): string[] => {
    const value = byPerson.get(id)?.get("13");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  };

  return employees.map(emp => {
    const own = byPerson.get(emp.id) ?? new Map<string, unknown>();
    const answers: QuestionnaireAnswerEntry[] = [
      { question: "Jabatan", answer: emp.position || "-" },
      { question: "Kuesioner Pra WAM", answer: done.has(emp.id) ? "Sudah diisi" : "Belum diisi" },
    ];
    for (const question of ARRANGEMENT_QUESTIONS) {
      if (question.key === "38" || question.key === "14" || question.key === "14c") continue; // shown as Kaos and Catatan makanan
      const text = answerText(own.get(question.key), names);
      if (text) answers.push({ question: question.label, answer: text, group: question.group });
    }
    const mutual = roommates(emp.id).filter(other => roommates(other).includes(emp.id)).map(other => names.get(other) ?? other);
    if (mutual.length) answers.push({ question: "Saling memilih sebagai teman sekamar", answer: mutual.join(", "), group: "Kamar" });
    const diet = [answerText(own.get("14"), names), answerText(own.get("14c"), names)].filter(Boolean).join(". ");
    return {
      id: emp.id,
      fullName: emp.full_name,
      department: emp.department || "-",
      groupName: groupOf.get(emp.id) ?? null,
      role: roleOfPosition(emp.position),
      mbti: mbti.get(emp.id) ?? null,
      questionnaireDone: done.has(emp.id),
      shirtSize: answerText(own.get("38"), names) || null,
      dietNote: diet || null,
      answers,
    };
  });
}
