import { notFound } from "next/navigation";
import { SessionDetail } from "@/components/pra-wam/SessionDetail";
import base from "@/components/pra-wam/pra-wam.module.css";
import type { SessionView } from "@/lib/pra-wam/agenda";
import type { SessionKind, SessionStatus } from "@/lib/pra-wam/sessions";
import { createPrivilegedClient } from "@/lib/server/supabase/admin";
import { sessionGroups } from "@/lib/server/pra-wam/session-groups";
import { songsForSessions } from "@/lib/server/pra-wam/session-songs";
import { peopleById } from "@/lib/server/pra-wam/tree-lighting";

export const dynamic = "force-dynamic";

/**
 * Detail sesi of Christmas Tree Lighting 2026 × CSR (11 Dec 2026) with the real data, read only, without signing in: what a
 * participant sees once the session is published and the groups announced. ?kelompok=1..10 shows a member of that group,
 * ?belum=1 before Umumkan. Local only (not found in production).
 */
const SESSION_ID = "6902efd2-d63b-4ef7-b554-77bce6eabb6b";

export default async function DevCtlSessionPage({ searchParams }: { searchParams: Promise<{ kelompok?: string; belum?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = await searchParams;
  const client = createPrivilegedClient();
  const [{ data: row }, { count }, stored, songs, people] = await Promise.all([
    client.from("pw_sessions").select("id,title,kind,description,status,starts_at,ends_at,location,room_id").eq("id", SESSION_ID).maybeSingle(),
    client.from("pw_session_participants").select("employee_id", { count: "exact", head: true }).eq("session_id", SESSION_ID),
    sessionGroups(),
    songsForSessions([SESSION_ID]),
    peopleById(),
  ]);
  if (!row) return <p style={{ padding: 24 }}>Sesi {SESSION_ID} tidak ditemukan.</p>;
  const at = Math.min(Math.max(Number(query.kelompok) || 2, 1), stored.groups.length || 1) - 1;
  const chosen = stored.groups[at];
  const meId = chosen?.memberIds[0] ?? "";
  const me = people.get(meId);
  const announced = !query.belum;
  const view: SessionView = {
    kind: "sesi",
    session: {
      id: row.id, title: row.title, kind: row.kind as SessionKind, description: row.description,
      // What participants see after Terbitkan (the stored session is still a draft).
      status: "terbit" as SessionStatus,
      planFrom: null, planTo: null, startsAt: row.starts_at, endsAt: row.ends_at,
      roomId: row.room_id, roomName: null, location: row.location,
      participantCount: count ?? 0, isParticipant: true, participants: null,
    },
    documents: [], storage: false, requests: [], rooms: [], minutes: null,
    attendance: { ready: false, checkedInAt: null, method: null, selfReady: false },
    viewer: { name: me?.name ?? "Peserta", manage: false, staff: false },
    songs,
    group: {
      announced, dresscode: stored.dresscode, album: stored.album,
      group: announced && chosen ? {
        name: chosen.name, jobdesk: chosen.jobdesk, dresscode: chosen.dresscode,
        members: chosen.memberIds.flatMap(id => { const person = people.get(id); return person ? [{ name: person.fullName || person.name, photo: person.photo ?? null, me: id === meId }] : []; }),
      } : null,
    },
  };
  return <div data-wam-look="natal" data-wam-theme="dark">
    <div className={base.app} style={{ minHeight: "100vh", padding: 20, maxWidth: 560, margin: "0 auto" }}>
      <SessionDetail view={view} now={new Date()} zone="WIB" />
    </div>
  </div>;
}
