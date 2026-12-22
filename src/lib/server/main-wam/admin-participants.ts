import "server-only";
import type { AdminParticipantRow } from "@/lib/main-wam/admin/sample-admin-v2";
import { createPrivilegedClient } from "@/lib/server/supabase/admin";

/*
 * Peserta & MBTI (Admin WAM): every active employee with their kelompok (mw_groups), MBTI
 * (pw_person_mbti) and whether they finished the Pra WAM kuesioner (cq_progress.completed_at).
 * Reads only columns that exist; one failing read leaves that field empty instead of falling back
 * to sample people.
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

export async function loadAdminParticipants(): Promise<AdminParticipantRow[]> {
  const db = createPrivilegedClient();
  const [empRes, mbtiRes, grpRes, memRes, formRes] = await Promise.all([
    db.from("employees").select("id,full_name,department,position").eq("active", true).order("full_name").limit(500),
    db.from("pw_person_mbti").select("employee_id,mbti"),
    db.from("mw_groups").select("id,name"),
    db.from("mw_group_members").select("employee_id,group_id"),
    db.from("cq_forms").select("id").eq("slug", "kuesioner").maybeSingle(),
  ]);
  if (empRes.error) throw empRes.error;
  const formId = (formRes.data as { id: string } | null)?.id;
  const doneRes = formId
    ? await db.from("cq_progress").select("employee_id").eq("form_id", formId).not("completed_at", "is", null)
    : { data: [] as { employee_id: string }[] };
  const done = new Set(((doneRes.data ?? []) as { employee_id: string }[]).map(r => r.employee_id));
  const mbti = new Map(((mbtiRes.data ?? []) as { employee_id: string; mbti: string }[]).map(r => [r.employee_id, r.mbti]));
  const groupName = new Map(((grpRes.data ?? []) as { id: string; name: string }[]).map(r => [r.id, r.name]));
  const groupOf = new Map(((memRes.data ?? []) as { employee_id: string; group_id: string }[]).map(r => [r.employee_id, groupName.get(r.group_id) ?? null]));
  return ((empRes.data ?? []) as Employee[]).map(emp => ({
    id: emp.id,
    fullName: emp.full_name,
    department: emp.department || "-",
    groupName: groupOf.get(emp.id) ?? null,
    role: roleOfPosition(emp.position),
    mbti: mbti.get(emp.id) ?? null,
    questionnaireDone: done.has(emp.id),
    shirtSize: null,
    dietNote: null,
    answers: [
      { question: "Jabatan", answer: emp.position || "-" },
      { question: "Kuesioner Pra WAM", answer: done.has(emp.id) ? "Sudah diisi" : "Belum diisi" },
    ],
  }));
}
