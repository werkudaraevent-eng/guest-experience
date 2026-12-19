import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { PesertaMbtiAdmin } from "@/components/admin/wam-acara/peserta/PesertaMbtiAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { SAMPLE_ADMIN_PARTICIPANTS, type AdminParticipantRow } from "@/lib/main-wam/admin/sample-admin-v2";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { createPrivilegedClient } from "@/lib/server/supabase/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: `Peserta & MBTI · ${WAM_EVENT_ADMIN_LABEL}` };

async function loadParticipants(): Promise<AdminParticipantRow[]> {
  try {
    const db = createPrivilegedClient();
    const [empRes, mbtiRes, grpRes, memRes] = await Promise.all([
      db.from("employees").select("id,full_name,department,shirt_size").order("full_name").limit(300),
      db.from("pw_person_mbti").select("employee_id,mbti"),
      db.from("mw_groups").select("id,name"),
      db.from("mw_group_members").select("employee_id,group_id"),
    ]);
    if (empRes.error || !empRes.data?.length) return SAMPLE_ADMIN_PARTICIPANTS;
    const mbtiMap = new Map<string, string>((mbtiRes.data ?? []).map((r: { employee_id: string; mbti: string }) => [r.employee_id, r.mbti]));
    const grpName = new Map<string, string>((grpRes.data ?? []).map((r: { id: string; name: string }) => [r.id, r.name]));
    const empGroup = new Map<string, string>((memRes.data ?? []).map((r: { employee_id: string; group_id: string }) => [r.employee_id, grpName.get(r.group_id) ?? ""]));
    return (empRes.data as { id: string; full_name: string; department?: string | null; shirt_size?: string | null }[]).map(emp => ({
      id: emp.id,
      fullName: emp.full_name,
      department: emp.department ?? "-",
      groupName: empGroup.get(emp.id) || null,
      role: "Peserta",
      mbti: mbtiMap.get(emp.id) ?? null,
      questionnaireDone: Boolean(mbtiMap.get(emp.id)),
      shirtSize: emp.shirt_size ?? null,
      dietNote: null,
      answers: [
        { question: "Sumber data", answer: "Terhubung ke database peserta dan pw_person_mbti." },
      ],
    }));
  } catch {
    return SAMPLE_ADMIN_PARTICIPANTS;
  }
}

export default async function PesertaMbtiAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const rows = await loadParticipants();
  return <WamAcaraFrame current="peserta">
    <PageHeader crumbs={wamAcaraCrumbs("peserta")} title="Peserta & MBTI" subtitle="Profil lengkap peserta, tipe MBTI, dan jawaban kuesioner Pra WAM (info untuk Admin dan BOD)." />
    <PesertaMbtiAdmin initial={rows} />
  </WamAcaraFrame>;
}
