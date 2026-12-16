import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LiveCms } from "@/components/leadership-reset/Live";
import { LR_MIGRATION } from "@/lib/leadership-reset/form";
import { ServiceError } from "@/lib/server/config";
import { cmsView } from "@/lib/server/leadership-reset";
import { LrNotice } from "../../Waiting";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { absolute: "CMS · Refleksi Leader" }, robots: { index: false, follow: false } };

/** Legacy keyed CMS link: authenticates with the CMS key (or admin session), 404 when key is invalid. */
export default async function LeadershipResetKeyedCmsPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const view = await cmsView(key).catch(error => {
    if (error instanceof ServiceError && error.status === 401) notFound();
    if (error instanceof ServiceError && error.status === 503) return null;
    throw error;
  });
  if (!view) return <LrNotice title="Menunggu migrasi">Database Refleksi Leader belum dipasang (<code>{LR_MIGRATION}</code>).</LrNotice>;
  return <LiveCms cmsKey={key} initial={view} />;
}
