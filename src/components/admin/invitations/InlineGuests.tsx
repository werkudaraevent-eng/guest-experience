"use client";

import { useEffect, useState } from "react";
import { Notice } from "@/components/ui";
import { InvitationManager } from "@/components/admin/invitations/InvitationManager";
import { adminRequest, errorMessage } from "@/components/admin/shared/api";
import { adminApi } from "@/lib/routes";
import type { EventInvitation } from "@/lib/server/invitations";
import type { EventRecord } from "@/lib/types";

/**
 * The guest list inside the event editor (7 Dec 2026): choosing "Tautan pribadi per tamu" no longer
 * sends the editor to the Daftar tamu page. The same manager loads here, so adding, importing from
 * Excel, copying links and sending over WhatsApp all happen where the choice was made.
 */
export function InlineGuests({ event, origin }: { event: EventRecord; origin: string }) {
  const [data, setData] = useState<{ invitations: EventInvitation[]; migrated: boolean } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    adminRequest<{ invitations: EventInvitation[]; migrated: boolean }>(adminApi(event.id, "invitations"))
      .then(result => { if (live && result.data) setData(result.data); })
      .catch(cause => { if (live) setError(errorMessage(cause)); });
    return () => { live = false; };
  }, [event.id]);
  if (error) return <Notice tone="error" role="alert">{error}</Notice>;
  if (!data) return <p className="field-hint" role="status">Memuat daftar tamu…</p>;
  return <InvitationManager event={event} initial={data.invitations} migrated={data.migrated} origin={origin} />;
}
