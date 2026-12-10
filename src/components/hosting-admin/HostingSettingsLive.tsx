"use client";

import { adminRequest } from "@/components/admin/shared/api";
import type { HostingOptions } from "@/lib/hosting/fields";
import type { Room } from "@/lib/pra-wam/appraisal";
import { hostingAdminApi } from "@/lib/routes";
import { HostingSettings } from "./HostingSettings";

/** Pengaturan in the real Admin: the changes are kept on the server (PUT /api/admin/hosting/settings). */
export function HostingSettingsLive({ initial, managers, rooms }: { initial: HostingOptions; managers: { name: string; job: string }[]; rooms: Room[] }) {
  return <HostingSettings initial={initial} managers={managers} rooms={rooms}
    saveOptions={async next => (await adminRequest<HostingOptions>(hostingAdminApi.settings, { method: "PUT", body: JSON.stringify(next) })).data ?? next} />;
}
