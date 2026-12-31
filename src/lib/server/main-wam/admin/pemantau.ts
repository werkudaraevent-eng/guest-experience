import "server-only";
import { freeEach, onceEach, parsePhotoKey, partsOf, type ContentRow, type ContentState, type Decision, type GameLine, type Judgement, type PemantauData, type PersonDetail, type PhotoSource, type PointLine } from "@/lib/main-wam/admin/pemantau";
import { gtsGameName } from "@/lib/main-wam/gts";
import { QUALITY_MIGRATION, type PostCheck, type PostDecision, type PostVerdict } from "@/lib/main-wam/kualitas";
import { HELD_NOTES, isWithdrawn, photoOfRef, withdrawalOf } from "@/lib/main-wam/poin";
import { countPoints } from "@/lib/main-wam/poin-hitung";
import { wibDate } from "@/lib/main-wam/rundown";
import { ServiceError } from "../../config";
import { databaseError } from "../../http";
import { inChunks, readAllPages, type PostgrestErrorLike } from "../../postgrest";
import { mwFail, mwMissing } from "../errors";
import { readPractices } from "../latihan";
import { allMissions } from "../misi/read";
import { viewAddress } from "../momen/storage";
import { mainWamAttendees, mainWamPeople } from "../people";
import { moderatePhotoAsSuper, moderatePhotoBy } from "../panitia/moderation";
import { moderateCommentBy } from "../panitia/moderation-comments";
import { returnPhotoPoints, withdrawPhotoPoints } from "../poin";
import { listGroupsReal } from "../read";
import { adminActor, db } from "./common";

/*
 * Pemantau's data (src/lib/main-wam/admin/pemantau.ts): the ledger, and what people sent (Momen, comments, proofs of Misi,
 * photos of the two rides games). Every caller has passed requireAdminPage / requireApiAdmin. Everything is read in pages
 * of 1,000, since one answer never holds more. Points and people must be there, or there is no page; a table of content
 * that cannot be read is named in `missing` instead of looking empty.
 */

type Pages<T> = (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestErrorLike | null }>;
type Table = ReturnType<ReturnType<typeof db>["from"]>;
/** All rows of a table, in the order of its id. */
const pagesOf = <T,>(table: string, columns: string, narrow: (query: ReturnType<Table["select"]>) => ReturnType<Table["select"]> = query => query): Pages<T> =>
  (from, to) => narrow(db().from(table).select(columns)).order("id").range(from, to) as unknown as ReturnType<Pages<T>>;

async function must<T>(pages: Pages<T>): Promise<T[]> {
  const { data, error } = await readAllPages<T>(pages);
  if (error && !mwMissing(error)) databaseError(error);
  return data ?? [];
}

type Entry = { id: string; employee_id: string; points: number | null; kind: string; mission_id: string | null; completion_id: string | null; ref: string | null; note: string | null; created_at: string };
const ENTRY = "id,employee_id,points,kind,mission_id,completion_id,ref,note,created_at";
type Hidden = { hidden_by: string | null; hidden_at: string | null; hidden_reason: string | null };
type Photo = Hidden & { id: string; owner_id: string; caption: string | null; status: string; instan: boolean; created_at: string };
type Comment = Hidden & { id: string; photo_id: string; employee_id: string; body: string; status: string; created_at: string };
/** Read with "*": the last two come with migration 202612310030. */
type Check = { has_face?: boolean | null; bonus_points?: number | null; id: string; verdict: PostVerdict | null; spam_score: number | null; ai_score: number | null; reason: string | null; checked_at: string | null; decision: PostDecision | null; decided_by: string | null; decided_at: string | null };
type Proof = { id: string; mission_id: string; employee_id: string; status: string; proof_key: string | null; note: string | null; created_at: string };
type Bingo = { id: string; cell_id: string; group_id: string; employee_id: string; file_key: string | null; status: string; created_at: string };
type Ride = { id: string; ride_id: string; group_id: string; employee_id: string; file_key: string | null; status: string; created_at: string };
type Free = { id: string; venue: string; group_id: string; employee_id: string; ride_name: string; ride_key: string; status: string; created_at: string };

const STATES: Record<string, ContentState> = {
  tampil: "tampil", disetujui: "tampil", sah: "tampil", ditinjau: "menunggu", menunggu: "menunggu", perlu_ditinjau: "menunggu", dikirim: "menunggu", diperiksa: "menunggu",
  ditolak: "ditolak", ulangi: "ditolak", disembunyikan: "disembunyikan", dihapus: "dihapus",
};
const stateOf = (status: string): ContentState => STATES[status] ?? "menunggu";

export async function loadPemantau(now = new Date()): Promise<PemantauData> {
  const missing: string[] = [];
  const content = async <T,>(name: string, pages: Pages<T>): Promise<T[]> => {
    const { data, error } = await readAllPages<T>(pages);
    if (error && !mwMissing(error)) { console.error(`main-wam: pemantau, ${name}`, error.code); if (!missing.includes(name)) missing.push(name); }
    return data ?? [];
  };
  const [entries, missions, groups, attendees, people, practices, photos, comments, proofs, bingo, cells, rideShots, rides, free, checks] = await Promise.all([
    must<Entry>(pagesOf("mw_point_entries", ENTRY)),
    allMissions(), listGroupsReal(), mainWamAttendees(), mainWamPeople(), readPractices(),
    content<Photo>("Timeline dan Instan", pagesOf("mw_photos", "id,owner_id,caption,status,instan,created_at,hidden_by,hidden_at,hidden_reason")),
    content<Comment>("Komentar", pagesOf("mw_photo_comments", "id,photo_id,employee_id,body,status,created_at,hidden_by,hidden_at,hidden_reason")),
    content<Proof>("Bukti misi", pagesOf("mw_mission_completions", "id,mission_id,employee_id,status,proof_key,note,created_at")),
    content<Bingo>("BNS", pagesOf("mw_bingo_submissions", "id,cell_id,group_id,employee_id,file_key,status,created_at")),
    content<{ id: string; title: string; points: number }>("BNS", pagesOf("mw_bingo_cells", "id,title,points")),
    content<Ride>("Jatim Park", pagesOf("mw_wahana_submissions", "id,ride_id,group_id,employee_id,file_key,status,created_at")),
    content<{ id: string; name: string; points: number }>("Jatim Park", pagesOf("mw_wahana_rides", "id,name,points")),
    content<Free>("Foto wahana di luar daftar", pagesOf("mw_free_photos", "id,venue,group_id,employee_id,ride_name,ride_key,status,created_at")),
    content<Check>("Penilaian AI", pagesOf("mw_post_checks", "*")),
  ]);

  const members = groups.data.flatMap(group => group.members.map(member => ({ employeeId: member.employeeId, groupId: group.id })));
  const groupOf = new Map(members.map(member => [member.employeeId, member.groupId]));
  const groupName = new Map(groups.data.map(group => [group.id, group.name]));
  const mission = new Map(missions.data.map(item => [item.id, item]));
  const shared = new Set(missions.data.filter(item => item.scope === "kelompok").map(item => item.id));
  const totals = countPoints(entries.map(row => ({ employeeId: row.employee_id, points: row.points ?? 0, kind: row.kind, missionId: row.mission_id })), shared, members);

  const ofPhoto = new Map<string, { points: number; bonus: number; held: number }>();
  const ofProof = new Map<string, number>();
  for (const { kind, ref, note, completion_id: completion, points: given } of entries) {
    const points = given ?? 0;
    if (completion) ofProof.set(completion, points);
    if (!ref || !["momen", "gratitude", "instan"].includes(kind)) continue;
    const photo = photoOfRef(ref);
    const sum = ofPhoto.get(photo) ?? { points: 0, bonus: 0, held: 0 };
    ofPhoto.set(photo, { points: sum.points + points, bonus: sum.bonus + (kind === "gratitude" ? points : 0), held: sum.held - (isWithdrawn(ref) && HELD_NOTES.includes(note ?? "") ? points : 0) });
  }

  /** Who sent it. What a kelompok sent for a game stays that kelompok's, also after its sender moved. */
  const from = (id: string, sentFor?: string) => {
    const groupId = sentFor ?? groupOf.get(id) ?? null;
    return { personId: id, person: people.get(id)?.fullName ?? "Tanpa nama", groupId, group: groupId ? groupName.get(groupId) ?? null : null };
  };
  const hidden = (row: Hidden & { status: string }) => (row.status === "disembunyikan" ? { hidden: { by: row.hidden_by ? people.get(row.hidden_by)?.fullName ?? null : null, at: row.hidden_at, reason: row.hidden_reason ?? "" } } : {});
  const judged = new Map(checks.map((row): [string, PostCheck] => [row.id, {
    verdict: row.verdict, spam: row.spam_score, ai: row.ai_score, reason: row.reason ?? "", at: row.checked_at, face: row.has_face ?? null, ...(row.bonus_points ? { bonus: row.bonus_points } : {}),
    ...(row.decision ? { decision: { as: row.decision, by: row.decided_by ? people.get(row.decided_by)?.fullName ?? null : null, at: row.decided_at ?? "" } } : {}),
  }]));
  const cell = new Map(cells.map(row => [row.id, row]));
  const ride = new Map(rides.map(row => [row.id, row]));
  const bnsPractice = !!practices["night-bingo"], jatimPractice = !!practices.wahana;
  const teamPoints = new Map([
    ...onceEach(proofs.filter(row => shared.has(row.mission_id)).map(row => ({ key: `misi:${row.id}`, group: groupOf.get(row.employee_id) ?? null, of: row.mission_id, points: ofProof.get(row.id) ?? 0, sah: row.status === "disetujui", at: row.created_at }))),
    ...onceEach(bnsPractice ? [] : bingo.map(row => ({ key: `bns:${row.id}`, group: row.group_id, of: row.cell_id, points: cell.get(row.cell_id)?.points ?? 0, sah: row.status === "sah", at: row.created_at }))),
    ...onceEach(jatimPractice ? [] : rideShots.map(row => ({ key: `jatim:${row.id}`, group: row.group_id, of: row.ride_id, points: ride.get(row.ride_id)?.points ?? 0, sah: row.status === "sah", at: row.created_at }))),
    ...freeEach(free.filter(row => !(row.venue === "bns" ? bnsPractice : jatimPractice)).map(row => ({ key: `bebas:${row.id}`, group: row.group_id, venue: row.venue, ride: row.ride_key, sah: row.status === "sah", at: row.created_at }))),
  ]);
  const team = (key: string, practice: boolean) => ({ key, team: true, points: teamPoints.get(key) ?? 0, ...(practice ? { practice } : {}) });

  const list: ContentRow[] = [
    ...photos.map((row): ContentRow => {
      const earned = ofPhoto.get(row.id), check = judged.get(row.id);
      return { key: `foto:${row.id}`, kind: row.instan ? "instan" : "timeline", ...from(row.owner_id), title: "", text: row.caption ?? "", at: row.created_at, state: stateOf(row.status), photo: true, points: earned?.points ?? 0, ...(earned?.bonus ? { bonus: earned.bonus } : {}), ...(earned?.held ? { held: earned.held } : {}), ...(check ? { check } : {}), ...hidden(row) };
    }),
    ...comments.map((row): ContentRow => ({ key: `komentar:${row.id}`, kind: "komentar", ...from(row.employee_id), title: "", text: row.body, at: row.created_at, state: stateOf(row.status), photo: false, points: null, on: `foto:${row.photo_id}`, ...hidden(row) })),
    ...proofs.map((row): ContentRow => {
      const key = `misi:${row.id}`;
      return { key, kind: "misi", ...from(row.employee_id), title: mission.get(row.mission_id)?.title ?? "Misi", text: row.note ?? "", at: row.created_at, state: stateOf(row.status), photo: !!row.proof_key, points: ofProof.get(row.id) ?? 0, ...(shared.has(row.mission_id) ? team(key, false) : {}) };
    }),
    ...bingo.map((row): ContentRow => ({ kind: "bns", ...from(row.employee_id, row.group_id), title: cell.get(row.cell_id)?.title ?? "Misi BNS", text: "", at: row.created_at, state: stateOf(row.status), photo: !!row.file_key, ...team(`bns:${row.id}`, bnsPractice) })),
    ...rideShots.map((row): ContentRow => ({ kind: "jatim", ...from(row.employee_id, row.group_id), title: ride.get(row.ride_id)?.name ?? "Wahana", text: "", at: row.created_at, state: stateOf(row.status), photo: !!row.file_key, ...team(`jatim:${row.id}`, jatimPractice) })),
    ...free.map((row): ContentRow => ({ kind: row.venue === "bns" ? "bns" : "jatim", ...from(row.employee_id, row.group_id), title: `${row.ride_name} (di luar daftar)`, text: "", at: row.created_at, state: stateOf(row.status), photo: true, ...team(`bebas:${row.id}`, row.venue === "bns" ? bnsPractice : jatimPractice) })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  const sent = new Map<string, number>();
  const last = new Map<string, string>();
  const seen = (id: string, at: string) => { const kept = last.get(id); if (!kept || Date.parse(at) > Date.parse(kept)) last.set(id, at); };
  for (const row of list) { sent.set(row.personId, (sent.get(row.personId) ?? 0) + 1); seen(row.personId, row.at); }
  for (const row of entries) seen(row.employee_id, row.created_at);

  // Everyone of the event, and whoever else sent something or has points (a BOD, someone who left).
  const ids = new Set([...attendees, ...totals.keys(), ...sent.keys()]);
  return {
    at: now.toISOString(),
    people: [...ids].map(id => {
      const { person, groupId, group } = from(id);
      return { id, name: person, department: people.get(id)?.department ?? "", groupId, group, total: totals.get(id)?.points ?? 0, parts: partsOf(totals.get(id)), content: sent.get(id) ?? 0, lastAt: last.get(id) ?? null };
    }),
    content: list,
    groups: groups.data.map(group => ({ id: group.id, name: group.name })),
    missing,
  };
}

/* ── One person ───────────────────────────────────────────────────────────────────────────────── */

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const DAY = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", timeZone: "UTC" });
const dayOf = (iso: string) => DAY.format(new Date(`${wibDate(iso)}T12:00:00Z`));

const TAKEN: Record<ReturnType<typeof withdrawalOf>, string> = { disembunyikan: "Ditarik karena disembunyikan: ", dihapus: "Ditarik karena dihapus: ", spam: "Ditahan, terdeteksi spam: ", ai: "Ditahan, terdeteksi buatan AI: " };

/** Every point of one person, newest first, and their levels of the games in the train. The lines add up to the total. */
export async function pemantauPerson(id: string): Promise<PersonDetail> {
  const [missions, groups, people, own] = await Promise.all([
    allMissions(), listGroupsReal(), mainWamPeople(),
    must<Entry & { created_by: string | null }>(pagesOf("mw_point_entries", `${ENTRY},created_by`, query => query.eq("employee_id", id))),
  ]);
  const mission = new Map(missions.data.map(item => [item.id, item]));
  const shared = missions.data.filter(item => item.scope === "kelompok").map(item => item.id);
  const members = groups.data.find(group => group.members.some(member => member.employeeId === id))?.members.map(member => member.employeeId) ?? [];
  const refs = [...new Set(own.flatMap(row => (row.ref && UUID.test(photoOfRef(row.ref)) && ["momen", "gratitude", "instan"].includes(row.kind) ? [photoOfRef(row.ref)] : [])))];
  const [teamEntries, captions, attempts, sessions, slots, colleagues, practices] = await Promise.all([
    shared.length && members.length ? must<Entry>(pagesOf("mw_point_entries", ENTRY, query => query.in("mission_id", shared).in("employee_id", members))) : [],
    inChunks(refs, chunk => must<{ id: string; caption: string | null }>(pagesOf("mw_photos", "id,caption", query => query.in("id", chunk)))),
    must<{ id: string; session_id: string; level: number; guess_correct: boolean; duration_sec: number; points: number | null; created_at: string }>(pagesOf("mw_gts_attempts", "id,session_id,level,guess_correct,duration_sec,points,created_at", query => query.eq("employee_id", id))),
    must<{ id: string; title: string }>(pagesOf("mw_gts_sessions", "id,title")),
    db().from("mw_gts_slots").select("session_id,spot_id").limit(500).then(({ data }) => (data ?? []) as { session_id: string; spot_id: string | null }[]),
    must<{ id: string }>(pagesOf("mw_gts_spots", "id", query => query.eq("category", "teman"))),
    readPractices(),
  ]);
  const asLedger = (row: Entry) => ({ employeeId: row.employee_id, points: row.points ?? 0, kind: row.kind, missionId: row.mission_id });
  const ownRows = own.filter(row => !(row.mission_id && shared.includes(row.mission_id)));
  const sum = countPoints([...ownRows, ...teamEntries].map(asLedger), new Set(shared), members.map(employeeId => ({ employeeId, groupId: "tim" }))).get(id);

  const caption = new Map(captions.map(row => [row.id, row.caption?.trim()]));
  const post = (row: Entry) => {
    const photo = row.ref ? photoOfRef(row.ref) : "";
    if (!caption.has(photo)) return { detail: isWithdrawn(row.ref) ? "Ditarik karena dihapus panitia" : "Fotonya sudah dihapus", photoKey: null };
    return { detail: `${isWithdrawn(row.ref) ? TAKEN[withdrawalOf(row.note)] : ""}${caption.get(photo) || "Tanpa caption"}`, photoKey: `foto:${photo}` };
  };
  const lineOf = (row: (typeof own)[number]): Pick<PointLine, "source" | "detail" | "photoKey"> => {
    switch (row.kind) {
      case "misi": return { source: "Misi mandiri", detail: (row.mission_id && mission.get(row.mission_id)?.title) || "Misi", photoKey: row.completion_id ? `misi:${row.completion_id}` : null };
      case "momen": return { source: "Timeline", ...post(row) };
      case "gratitude": return { source: "Bonus syukur", ...post(row) };
      case "instan": return { source: "Instan", ...post(row) };
      case "interaksi": return { source: "Reaksi, komentar", detail: `Jumlah tanggal ${dayOf(row.created_at)}`, photoKey: null };
      case "karbon": return { source: "Jejak karbon", detail: "Mengisi Jejak karbon", photoKey: null };
      default: return { source: "Dari panitia", detail: [row.note?.trim() || "Tanpa alasan", row.created_by && people.get(row.created_by)?.fullName].filter(Boolean).join(" · "), photoKey: null };
    }
  };
  const lines: PointLine[] = ownRows.map(row => ({ id: row.id, at: row.created_at, points: row.points ?? 0, ...lineOf(row) })).sort((a, b) => Date.parse(b.at!) - Date.parse(a.at!));
  if (sum?.groupShare) lines.unshift({ id: "bagian", at: null, source: "Misi kelompok", detail: `Bagian rata dari poin misi kelompok, dibagi ${members.length} anggota`, points: sum.groupShare, photoKey: null });

  const teman = new Set(colleagues.map(row => row.id));
  const title = new Map(sessions.map(row => [row.id, gtsGameName(row.title, slots.some(slot => slot.session_id === row.id && !!slot.spot_id && teman.has(slot.spot_id)))]));
  const practice = !!practices["guess-the-spot"];
  const games: GameLine[] = attempts.map(row => ({
    id: row.id, at: row.created_at, game: title.get(row.session_id) ?? "Game di kereta", practice, points: practice ? 0 : row.points ?? 0,
    detail: `Level ${row.level}, tebakan ${row.guess_correct ? "benar" : "salah"}, ${row.duration_sec} detik`,
  })).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return { lines, total: sum?.points ?? 0, games };
}

/* ── Hiding and deleting ──────────────────────────────────────────────────────────────────────── */

/**
 * Hides a post or comment, shows it again, or deletes it: the panitia's own decisions (Moderasi), logged. Those delete only what is hidden, so Hapus on something still shown hides it first: whatever goes
 * wrong after that, nobody sees it any more.
 */
export async function decidePemantau(input: Decision): Promise<void> {
  const { employeeId } = await adminActor();
  const decide = deciderOf(input, employeeId);
  if (input.action !== "hapus" || input.from === "disembunyikan") return decide(input.action, input.from);
  await decide("sembunyikan", input.from);
  try { await decide("hapus", "disembunyikan"); }
  catch (problem) {
    throw new ServiceError(problem instanceof ServiceError ? problem.status : 500, `Sudah disembunyikan, tetapi belum terhapus. ${problem instanceof ServiceError ? problem.message : "Coba Hapus sekali lagi."}`);
  }
}

/**
 * The panitia's own word about a post, over the AI's: spam or AI-made holds its points, fine gives back what was held and the rest of what a doubted post is worth. Kept
 * with who said it before the points change, so what is held can always be seen and undone. The post itself stays up.
 */
export async function judgePemantau({ key, as }: Judgement): Promise<void> {
  const { employeeId } = await adminActor();
  const id = key.slice("foto:".length).toLowerCase();
  const { data, error } = await db().from("mw_photos").select("id,status").eq("id", id).limit(1);
  if (error) databaseError(error);
  const photo = (data as { status: string }[] | null)?.[0];
  if (!photo) throw new ServiceError(404, "Foto ini sudah tidak ada.");
  if (photo.status !== "tampil") throw new ServiceError(409, "Postingan ini sedang tidak tampil. Tampilkan lagi dulu, lalu nilai.");
  const { error: unsaved } = await db().from("mw_post_checks").upsert({ id, decision: as, decided_by: employeeId, decided_at: new Date().toISOString() }, { onConflict: "id" });
  if (unsaved) mwFail(unsaved, QUALITY_MIGRATION);
  if (!(await (as === "wajar" ? returnPhotoPoints(id, "wajar") : withdrawPhotoPoints(id, as)))) throw new ServiceError(500, "Penilaian tersimpan, tetapi poinnya belum berubah. Tekan sekali lagi.");
}

type Decide = (action: Decision["action"], from: Decision["from"]) => Promise<void>;
/** The panitia's step for this kind of content, with the reason and note given; 422 when the reason is not one of its own. */
function deciderOf({ key, action: asked, from: seen, note, reason: given }: Decision, by: string | null): Decide {
  const [source, id] = key.split(":");
  const reason = asked === "tampilkan" ? null : given;
  if (source === "komentar") {
    if (reason === "keberatan" || seen === "menunggu") throw new ServiceError(422, "Tindakan ini tidak bisa untuk komentar ini.");
    return (action, from) => moderateCommentBy(by, id, { action, from: from === "disembunyikan" ? from : "tampil", note, reason });
  }
  if (reason === "spam") throw new ServiceError(422, "Tindakan ini tidak bisa untuk foto ini.");
  return (action, from) => {
    const decision = { action, from: from === "menunggu" ? "ditinjau" as const : from, note, reason };
    return by ? moderatePhotoBy(by, id, decision) : moderatePhotoAsSuper(id, decision);
  };
}

/* ── Pictures ─────────────────────────────────────────────────────────────────────────────────── */

/** Where each source keeps its file, and the small copy when there is one. */
const FILES: Record<PhotoSource, { table: string; large: string; small?: string }> = {
  foto: { table: "mw_photos", large: "file_key", small: "thumb_key" },
  misi: { table: "mw_mission_completions", large: "proof_key", small: "proof_thumb_key" },
  bns: { table: "mw_bingo_submissions", large: "file_key" },
  jatim: { table: "mw_wahana_submissions", large: "file_key" },
  bebas: { table: "mw_free_photos", large: "file_key" },
};

/** Short-lived addresses of the pictures of these rows; one that is gone or unknown is left out. */
export async function pemantauPhotos(keys: readonly string[], size: "kecil" | "besar"): Promise<Record<string, string>> {
  const wanted = new Map<PhotoSource, string[]>();
  for (const key of keys) { const found = parsePhotoKey(key); if (found) wanted.set(found.source, [...(wanted.get(found.source) ?? []), found.id]); }
  const out: Record<string, string> = {};
  await Promise.all([...wanted].map(async ([source, ids]) => {
    const { table, large, small } = FILES[source];
    const { data, error } = await db().from(table).select(["id", large, small].filter(Boolean).join(",")).in("id", ids);
    if (error) { if (mwMissing(error)) return; databaseError(error); }
    await Promise.all(((data ?? []) as unknown as Record<string, string | null>[]).map(async row => {
      const file = (size === "kecil" && small ? row[small] : null) ?? row[large];
      const address = file ? await viewAddress(file, size).catch(() => null) : null;
      if (address) out[`${source}:${row.id}`] = address;
    }));
  }));
  return out;
}
