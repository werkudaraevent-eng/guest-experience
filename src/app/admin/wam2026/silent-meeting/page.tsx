import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";

/** Silent Meeting dihapus dari Admin WAM 2026; tautan lama diarahkan ke Game dan WLM. */
export default async function SilentMeetingAdminPage() {
  await requireAdminPage();
  redirect("/admin/wam2026/game");
}
