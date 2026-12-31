import "server-only";
import type { AnnounceInput } from "@/lib/main-wam/panitia/schemas";
import type { DeliveryResult, Recipient } from "@/lib/main-wam/panitia/recipients";
import { namedNote, namelessNote } from "@/lib/name-slot";
import { closesAtProblem } from "@/lib/main-wam/pilihan";
import { mainWamPath } from "@/lib/routes";
import { peopleWithPhone, pushPublicKey, sendPush } from "../../pra-wam/push";
import { sampleOnlyFor } from "@/lib/main-wam/demo";
import type { AnnouncementAudience, MainWamViewer } from "@/lib/main-wam/types";
import { ServiceError } from "../../config";
import { databaseError } from "../../http";
import { demoOn } from "../demo";
import { demoSent } from "../demo-panitia";
import { mwMissing } from "../errors";
import type { MainWamContext } from "../gate";
import { mainWamAudience, sendMainWamNoteDetailed } from "../notes";
import { mainWamEventPeople, mainWamPeople } from "../people";
import { choicesReady, createChoice } from "../pilihan";
import { db } from "./common";
import { waitingUpdate } from "./rundown";

/*
 * Kirim pengumuman (K06): to everyone, some departments, or panitia only, through
 * fondasi's one inbox (sendMainWamNote: lonceng + push; a panitia's announcement always reaches the
 * phone, also in jam tenang). "Sematkan di Beranda" pins it until a time. The panitia see what was
 * sent and by whom ("dikirim Dimas · 10.28"), unpin it, or remove it. "{nama}" in its text is each
 * recipient's nama panggilan, on the phone and in the app (31 Dec 2026, name-slot.ts).
 */

export type AudienceCounts = {
  semua: number;
  panitia: number;
  departments: { name: string; count: number }[];
};
export type SentAnnouncement = {
  id: string; title: string; body: string; at: string; by: string | null; audience: string; pinnedUntil: string | null;
  /** What it reached when it went out: only on an announcement sent in this session (nothing is stored). */
  delivery?: DeliveryResult;
  /** It carries a Pilihan peserta (21c): the list shows "Lihat hasil" (mainWamPath.choiceManage(id)). */
  choice?: boolean;
};
export type AnnounceData = {
  migrated: boolean; counts: AudienceCounts; sent: SentAnnouncement[];
  /** Everyone Main WAM is on for, with who has a phone on: the list "Pilih orang" and the reach line read. */
  people: Recipient[];
  /** The panitia's own call name ("dikirim Dimas") for what they send now. */
  me: string;
};

/** How many each choice reaches now (within the people Main WAM is on for). */
async function audienceCounts(context: MainWamContext): Promise<AudienceCounts> {
  const [within, people, roles] = await Promise.all([mainWamAudience(context.settings), mainWamPeople(), mainWamEventPeople()]);
  const inside = new Set(within);
  const departments = new Map<string, number>();
  for (const id of within) {
    const department = people.get(id)?.department.trim();
    if (department) departments.set(department, (departments.get(department) ?? 0) + 1);
  }
  return {
    semua: within.length,
    panitia: [...roles.panitia].filter(id => inside.has(id)).length,
    departments: [...departments.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name, "id")),
  };
}

type SentRow = { id: string; title: string; body: string; created_at: string; created_by: string | null; audience_label: string; mw_notes: { kind: string; pinned_until: string | null } | { kind: string; pinned_until: string | null }[] | null };

/** The latest announcements panitia sent (newest first). */
async function sentAnnouncements(limit = 20): Promise<{ migrated: boolean; sent: SentAnnouncement[] }> {
  const { data, error } = await db().from("pw_announcements").select("id,title,body,created_at,created_by,audience_label,mw_notes!inner(kind,pinned_until)")
    .eq("mw_notes.kind", "pengumuman").order("created_at", { ascending: false }).limit(limit);
  if (error) {
    if (mwMissing(error) || error.code === "PGRST200") return { migrated: false, sent: [] };
    databaseError(error);
  }
  const rows = (data ?? []) as unknown as SentRow[];
  const [people, withChoice] = await Promise.all([mainWamPeople(), choiceIds(rows.map(row => row.id))]);
  return {
    migrated: true,
    sent: rows.map(row => {
      const note = Array.isArray(row.mw_notes) ? row.mw_notes[0] : row.mw_notes;
      return {
        ...namelessNote({ id: row.id, title: row.title, body: row.body }), at: row.created_at, by: row.created_by ? people.get(row.created_by)?.name ?? null : null, audience: row.audience_label, pinnedUntil: note?.pinned_until ?? null,
        ...(withChoice.has(row.id) ? { choice: true } : {}),
      };
    }),
  };
}

/** Which of these announcements carry a choice (none before the choice's migration, or when the read fails). */
async function choiceIds(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  try {
    const { data, error } = await db().from("mw_choices").select("announcement_id").in("announcement_id", ids);
    return error ? new Set() : new Set(((data ?? []) as { announcement_id: string }[]).map(row => row.announcement_id));
  } catch { return new Set(); }
}

/** Everyone the announcement can reach (the same set as mainWamAudience), with their phones. Demo: the sample's made-up people. */
async function recipients(context: MainWamContext): Promise<Recipient[]> {
  const [within, people, roles] = await Promise.all([mainWamAudience(context.settings), mainWamPeople(), mainWamEventPeople()]);
  const phones = await peopleWithPhone(within);
  return within.flatMap(id => {
    const person = people.get(id);
    return person ? [{ id, name: person.name, department: person.department.trim(), bod: roles.bod.has(id), panitia: roles.panitia.has(id), photo: person.photo ?? null, phone: phones.has(id) }] : [];
  });
}

export async function announceData(context: MainWamContext): Promise<AnnounceData> {
  const [counts, sent, people] = await Promise.all([audienceCounts(context), sentOrSample(context.viewer), recipients(context)]);
  return { migrated: sent.migrated && context.settings.migrated, counts, sent: sent.sent, people, me: context.viewer.name };
}

export async function listSent(viewer?: Pick<MainWamViewer, "demo">): Promise<{ migrated: boolean; sent: SentAnnouncement[] }> {
  return sentOrSample(viewer, 50);
}

/** Mode demo: the sample's sent announcements while there are none, or always for a role the account is not (who sent what is theirs to read). */
async function sentOrSample(viewer: Pick<MainWamViewer, "demo"> | undefined, limit = 20): Promise<{ migrated: boolean; sent: SentAnnouncement[] }> {
  if (viewer && sampleOnlyFor(viewer, "kelola")) return { migrated: true, sent: demoSent() };
  const real = await sentAnnouncements(limit);
  return real.sent.length || !(await demoOn()) ? real : { migrated: true, sent: demoSent() };
}

/** The pin must end later today or tomorrow: after now, within 48 hours. */
function checkPin(pinnedUntil: string | null, now: Date) {
  if (!pinnedUntil) return;
  const until = Date.parse(pinnedUntil);
  if (until <= now.getTime()) throw new ServiceError(422, "Pilih jam setelah sekarang.", { pinnedUntil: ["Pilih jam setelah sekarang."] });
  if (until - now.getTime() > 48 * 3_600_000) throw new ServiceError(422, "Sematkan paling lama 2 hari.", { pinnedUntil: ["Sematkan paling lama 2 hari."] });
}

/**
 * Sends it now: how many got it in the bell, and what reached the phones (counted while sending,
 * nothing stored). The panitia's own announcement always goes to the phone, also in quiet hours.
 */
export async function sendAnnouncement(context: MainWamContext, input: AnnounceInput, now = new Date()): Promise<{ id: string; audience: string; count: number; delivery: DeliveryResult | null; choiceId?: string }> {
  checkPin(input.pinnedUntil, now);
  const audience: AnnouncementAudience = input.audience;
  const { choice } = input;
  if (choice) {
    // Checked before anything goes out: a bad closing time, or a database without the choice's tables, sends nothing.
    const problem = closesAtProblem(choice.closesAt, now);
    if (problem) throw new ServiceError(422, problem, { "choice.closesAt": [problem] });
    if (!(await choicesReady())) throw waitingUpdate();
  }
  try {
    const sent = await sendMainWamNoteDetailed({
      kind: "pengumuman", title: input.title, body: input.body, to: { audience }, pinnedUntil: input.pinnedUntil, by: context.viewer.id, awaitPush: true,
      // The choice's own id is the announcement's, known only after it is written: the tap opens the list of choices.
      ...(choice ? { link: mainWamPath.choices } : {}),
    });
    if (!choice) return sent;
    try {
      await createChoice(sent.id, choice, context.viewer.id);
    } catch (error) {
      // No announcement that asks for an answer nobody can give: take it back (its receipts and note go with it).
      await db().from("pw_announcements").delete().eq("id", sent.id);
      if (error instanceof ServiceError && error.status === 422) throw error;
      throw new ServiceError(error instanceof ServiceError ? error.status : 500, "Pilihan gagal disimpan, pengumuman dibatalkan. Coba kirim lagi.");
    }
    return { ...sent, choiceId: sent.id };
  } catch (error) {
    if (error instanceof ServiceError) {
      if (error.status === 503 && /migrasi/.test(error.message)) throw waitingUpdate();
      throw error;
    }
    throw error;
  }
}

/**
 * "Kirim tes ke saya": the typed title and text as a push to the panitia's own phones only (no bell
 * note, nobody else). Says how many phones it reached; 404 when there is none yet.
 */
export async function sendAnnouncementTest(context: MainWamContext, input: { title: string; body: string }): Promise<{ sent: number; failed: number; phones: number }> {
  if (!pushPublicKey()) throw new ServiceError(503, "Notifikasi HP belum disiapkan di server.");
  const { title, body } = namedNote({ title: input.title, body: input.body }, context.viewer.name);
  const result = await sendPush([context.viewer.id], { title, body, url: mainWamPath.notifications, tag: "tes-pengumuman", kind: "tes" }, "pengumuman", new Date(), { ttl: 600, urgency: "high" });
  if (!result.phones) throw new ServiceError(404, "Belum ada HP yang aktif untuk akunmu. Aktifkan dulu di Saya → Pengaturan → Notifikasi.");
  return { sent: result.sent, failed: result.failed, phones: result.phones };
}

async function ownAnnouncement(id: string): Promise<void> {
  const { data, error } = await db().from("mw_notes").select("kind").eq("announcement_id", id).maybeSingle();
  if (error) { if (mwMissing(error)) throw waitingUpdate(); databaseError(error); }
  if (!data || data.kind !== "pengumuman") throw new ServiceError(404, "Pengumuman ini sudah tidak ada.");
}

/** Lepas dari Beranda. */
export async function unpinAnnouncement(context: MainWamContext, id: string): Promise<void> {
  await ownAnnouncement(id);
  const { error } = await db().from("mw_notes").update({ pinned_until: null, updated_by: context.viewer.id, updated_at: new Date().toISOString() }).eq("announcement_id", id);
  if (error) databaseError(error);
}

/** Hapus: gone from everyone's lonceng (a phone's push already shown stays). */
export async function removeAnnouncement(id: string): Promise<void> {
  await ownAnnouncement(id);
  const { error } = await db().from("pw_announcements").delete().eq("id", id);
  if (error) databaseError(error);
}
