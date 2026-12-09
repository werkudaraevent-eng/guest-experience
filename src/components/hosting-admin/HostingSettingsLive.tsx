"use client";

import { adminRequest } from "@/components/admin/shared/api";
import type { HostingOptions } from "@/lib/hosting/fields";
import { hostingAdminApi } from "@/lib/routes";
import { HostingSettings } from "./HostingSettings";

/** Pengaturan in the real Admin: the changes are kept on the server (PUT /api/admin/hosting/settings). */
export function HostingSettingsLive({ initial, managers }: { initial: HostingOptions; managers: { name: string; job: string }[] }) {
  return <HostingSettings initial={initial} managers={managers}
    saveOptions={async next => (await adminRequest<HostingOptions>(hostingAdminApi.settings, { method: "PUT", body: JSON.stringify(next) })).data ?? next} />;
}
