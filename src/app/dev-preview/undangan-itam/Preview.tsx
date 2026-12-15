"use client";

import { Invitation } from "@/components/pra-wam/invitation/Invitation";
import type { InvitationData } from "@/lib/pra-wam/invitation";
import type { SeatingData } from "@/lib/pra-wam/invitation-seating";

/** Dev preview of the ITAMxBOD invitation with made-up data; "answering" only waits a moment and saves nothing. */
export function Preview({ data, seating }: { data: InvitationData; seating: SeatingData }) {
  return <div style={{ maxWidth: 560, margin: "0 auto", padding: "16px 0" }}>
    <p style={{ margin: "0 0 12px", fontSize: 13, opacity: .7 }}>Contoh Beranda. Undangan terbuka sendiri; tutup untuk melihat kartunya.</p>
    <Invitation data={data} save={() => new Promise(resolve => setTimeout(resolve, 400))} calendarHref="#" loadSeat={() => new Promise(resolve => setTimeout(() => resolve(seating), 400))} />
  </div>;
}
