import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { QuestionnaireFrame } from "@/components/admin/wam/questionnaire/QuestionnaireFrame";
import { RoomsMovedNotice } from "@/components/admin/wam-acara/isi/RoomsMovedNotice";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { WAM_ADMIN_LABEL } from "@/components/admin/wam/sections";

export const dynamic = "force-dynamic";
export const metadata = { title: `Kamar · Kuesioner · ${WAM_ADMIN_LABEL}`, robots: { index: false, follow: false } };

/** Kuesioner → Kamar since 24 Dec 2026: only a pointer to Admin WAM 2026 → Kamar, where rooms are arranged (owner's decision). */
export default async function StayRoomsPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  return <QuestionnaireFrame current="kamar">
    <RoomsMovedNotice />
  </QuestionnaireFrame>;
}
