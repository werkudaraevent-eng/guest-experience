import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LiveCms } from "@/components/leadership-reset/Live";
import { LR_MIGRATION } from "@/lib/leadership-reset/form";
import { ADMIN_LOGIN, leadershipResetPath } from "@/lib/routes";
import { ServiceError } from "@/lib/server/config";
import { cmsView } from "@/lib/server/leadership-reset";
import { LrNotice } from "../Waiting";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "CMS · Refleksi Leader" }, robots: { index: false, follow: false } };

/** /refleksi/kelola: the CMS, requiring an admin session. */
export default async function LeadershipResetCmsPage() {
  const view = await cmsView(null).catch(error => {
    if (error instanceof ServiceError && error.status === 401) {
      redirect(`${ADMIN_LOGIN}?next=${encodeURIComponent(leadershipResetPath.cmsHome)}`);
    }
    if (error instanceof ServiceError && error.status === 503) return null;
    throw error;
  });
  if (!view) return <LrNotice title="Menunggu migrasi">Database Refleksi Leader belum dipasang (<code>{LR_MIGRATION}</code>).</LrNotice>;
  return <LiveCms cmsKey="" initial={view} />;
}
