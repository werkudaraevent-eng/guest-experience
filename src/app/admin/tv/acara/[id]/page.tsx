import { notFound } from "next/navigation";
import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { TvAdminFrame } from "@/components/admin/tv/TvAdminFrame";
import { AdminScreenControl } from "@/components/screen/Live";
import { screenPath } from "@/lib/routes";
import { shareUrl } from "@/lib/site-url";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { screenById } from "@/lib/server/tv/event-screens";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kontrol layar acara · Admin TV" };

/** The operator's panel for one event screen (15 Des 2026): tap a scene, the screen shows it. */
export default async function TvEventScreenPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const screen = await screenById(id).catch(() => null);
  if (!screen) notFound();
  return <TvAdminFrame current="acara">
    <AdminScreenControl id={screen.id} displayUrl={`${shareUrl().origin}${screenPath(screen.slug)}`} />
  </TvAdminFrame>;
}
