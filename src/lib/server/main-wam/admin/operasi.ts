import "server-only";
import { roleOfPosition } from "../admin-participants";
import {
  dayOf, dayStart, FALLBACK_FIRST_DAY,
  type AdminComment, type InternPerson, type InternTask, type OperasiData, type OperasiInput,
} from "@/lib/main-wam/admin/operasi";
import { spillSession, spillTexts } from "@/lib/main-wam/spill";
import { ServiceError } from "../../config";
import { mainWamPeople } from "../people";
import { moderatePhotoBy, realModeration } from "../panitia/moderation";
import { moderateCommentBy } from "../panitia/moderation-comments";
import { allSessionsReal } from "../read";
import { mainWamSettingsState, writeSettingsColumns } from "../settings";
import { adminActor, adminFail, db, WAITING_MESSAGE } from "./common";

/*
 * Admin WAM → Moderasi & Acara on the server (see src/lib/main-wam/admin/operasi.ts). Photos are decided through
 * the same database step as the panitia's Moderasi Momen, signed with the admin's own WAM account, comments through
 * the same function as the panitia's; Award Night, Kru Intern and the Klasemen switch are written here. Every database refusal is said plainly.
 */

type CommentRow = { id: string; photo_id: string; employee_id: string; body: string; created_at: string; status: string; hidden_reason: string | null };
type TaskRow = { id: string; title: string; starts_at: string; assignee_id: string | null; done_at: string | null };
type EmployeeRow = { id: string; full_name: string; position: string | null };

async function firstDay(): Promise<string> {
  try { return (await mainWamSettingsState()).event.startDate || FALLBACK_FIRST_DAY; } catch { return FALLBACK_FIRST_DAY; }
}

/** Comments someone reported or panitia hid, newest first. */
async function moderatedComments(): Promise<AdminComment[]> {
  const { data: reports, error: reportsError } = await db().from("mw_photo_comment_reports").select("comment_id").limit(5000);
  if (reportsError) adminFail(reportsError);
  const count = new Map<string, number>();
  for (const row of (reports ?? []) as { comment_id: string }[]) count.set(row.comment_id, (count.get(row.comment_id) ?? 0) + 1);
  const columns = "id,photo_id,employee_id,body,created_at,status,hidden_reason";
  const [reported, hidden] = await Promise.all([
    count.size ? db().from("mw_photo_comments").select(columns).in("id", [...count.keys()]).neq("status", "dihapus") : Promise.resolve({ data: [], error: null }),
    db().from("mw_photo_comments").select(columns).eq("status", "disembunyikan").order("hidden_at", { ascending: false }).limit(100),
  ]);
  if (reported.error) adminFail(reported.error);
  if (hidden.error) adminFail(hidden.error);
  const rows = new Map<string, CommentRow>();
  for (const row of [...(reported.data ?? []), ...(hidden.data ?? [])] as CommentRow[]) rows.set(row.id, row);
  if (!rows.size) return [];
  const people = await mainWamPeople();
  return [...rows.values()]
    .map((row): AdminComment => ({
      id: row.id, photoId: row.photo_id, author: people.get(row.employee_id)?.name ?? "Tanpa nama", body: row.body, createdAt: row.created_at,
      status: row.status === "disembunyikan" ? "disembunyikan" : "tampil", reports: count.get(row.id) ?? 0, hiddenReason: row.hidden_reason ?? "",
    }))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/** Active employees whose position is an internship: the people a Kru Intern task can go to. */
async function interns(): Promise<InternPerson[]> {
  const { data, error } = await db().from("employees").select("id,full_name,position").eq("active", true).limit(2000);
  if (error) adminFail(error);
  return ((data ?? []) as EmployeeRow[])
    .filter(row => roleOfPosition(row.position) === "Intern")
    .map(row => ({ id: row.id, name: row.full_name }))
    .sort((a, b) => a.name.localeCompare(b.name, "id"));
}

async function tasks(people: InternPerson[], first: string): Promise<InternTask[]> {
  const { data, error } = await db().from("mw_intern_tasks").select("id,title,starts_at,assignee_id,done_at").order("starts_at").order("created_at").limit(500);
  if (error) adminFail(error);
  const names = new Map(people.map(person => [person.id, person.name]));
  return ((data ?? []) as TaskRow[]).map(row => ({
    id: row.id, title: row.title, day: dayOf(first, row.starts_at), startsAt: row.starts_at,
    assigneeId: row.assignee_id, assignee: row.assignee_id ? names.get(row.assignee_id) ?? "Bukan intern aktif" : null, done: !!row.done_at,
  }));
}

async function acara(): Promise<OperasiData["acara"]> {
  const [settings, rundown, { data, error }] = await Promise.all([
    mainWamSettingsState(),
    allSessionsReal(),
    db().from("mw_award_night_state").select("reveal_stage,wrapped_open").eq("id", 1).maybeSingle(),
  ]);
  if (error) adminFail(error);
  const row = data as { reveal_stage: number; wrapped_open: boolean } | null;
  const { spill } = settings.moduleConfig;
  const covered = spill?.texts ?? spillTexts(rundown.data);
  const sessions = rundown.data.filter(session => covered[session.id]).map(session => spillSession(session, spill)).map(({ id, title, description }) => ({ id, title, description }));
  return { spill: { closed: !!spill, sessions }, klasemenTampil: settings.moduleConfig.klasemenTampil === true, wrappedOpen: row?.wrapped_open ?? false, revealStage: row?.reveal_stage ?? 0 };
}

/** Everything the page shows. Before the Main WAM tables exist: empty, with migrated false. */
export async function loadOperasi(now = new Date()): Promise<OperasiData> {
  const empty: OperasiData = { photos: { reported: [], hidden: [] }, comments: [], acara: { klasemenTampil: false, wrappedOpen: false, revealStage: 0, spill: { closed: false, sessions: [] } }, interns: [], tasks: [], migrated: false };
  try {
    const first = await firstDay();
    const [moderation, comments, people, state] = await Promise.all([realModeration(now), moderatedComments(), interns(), acara()]);
    return {
      photos: { reported: moderation.reported, hidden: moderation.hidden }, comments, acara: state, interns: people,
      tasks: await tasks(people, first), migrated: moderation.migrated,
    };
  } catch (error) {
    if (error instanceof ServiceError && error.message === WAITING_MESSAGE) return empty;
    throw error;
  }
}

const notFound = () => new ServiceError(404, "Data ini sudah tidak ada. Muat ulang halaman.");

async function setComment(input: Extract<OperasiInput, { section: "comment" }>): Promise<void> {
  const { employeeId } = await adminActor();
  await moderateCommentBy(employeeId, input.commentId, input.hidden
    ? { action: "sembunyikan", from: "tampil", reason: null, note: input.reason }
    : { action: "tampilkan", from: "disembunyikan", reason: null, note: "" });
}

/** Closes the spill with the short texts of the sessions as they are now, or opens it. */
async function setSpill(closed: boolean): Promise<void> {
  const { spill: _old, ...rest } = (await mainWamSettingsState()).moduleConfig;
  void _old;
  if (!closed) { await writeSettingsColumns({ module_config: rest }); return; }
  const texts = spillTexts((await allSessionsReal()).data);
  if (!Object.keys(texts).length) throw new ServiceError(409, "Sesi Gelar Karya tidak ada di Rundown, jadi tidak ada yang ditutup.");
  await writeSettingsColumns({ module_config: { ...rest, spill: { texts } } });
}

async function setAcara(input: Extract<OperasiInput, { section: "acara" }>): Promise<void> {
  if (input.klasemenTampil !== undefined) {
    const saved = await mainWamSettingsState();
    const { klasemenTampil: _old, ...rest } = saved.moduleConfig;
    void _old;
    await writeSettingsColumns({ module_config: input.klasemenTampil ? { ...rest, klasemenTampil: true } : rest });
  }
  if (input.spillClosed !== undefined) await setSpill(input.spillClosed);
  if (input.wrappedOpen === undefined && input.revealStage === undefined) return;
  const values: Record<string, unknown> = { id: 1 };
  if (input.wrappedOpen !== undefined) values.wrapped_open = input.wrappedOpen;
  if (input.revealStage !== undefined) values.reveal_stage = input.revealStage;
  const { error } = await db().from("mw_award_night_state").upsert(values, { onConflict: "id" });
  if (error) adminFail(error);
}

async function addTask(input: Extract<OperasiInput, { section: "task_add" }>): Promise<void> {
  if (input.assigneeId && !(await interns()).some(person => person.id === input.assigneeId)) {
    throw new ServiceError(422, "Penanggung jawab harus intern yang aktif.", { assigneeId: ["Pilih intern dari daftar."] });
  }
  const { error } = await db().from("mw_intern_tasks").insert({ title: input.title, assignee_id: input.assigneeId, starts_at: dayStart(await firstDay(), input.day) });
  if (error) adminFail(error);
}

async function setTaskDone(input: Extract<OperasiInput, { section: "task_done" }>): Promise<void> {
  const { data, error } = await db().from("mw_intern_tasks").update({ done_at: input.done ? new Date().toISOString() : null }).eq("id", input.id).select("id");
  if (error) adminFail(error);
  if (!(data ?? []).length) throw notFound();
}

async function deleteTask(input: Extract<OperasiInput, { section: "task_delete" }>): Promise<void> {
  const { error } = await db().from("mw_intern_tasks").delete().eq("id", input.id);
  if (error) adminFail(error);
}

/** One change from the page; the caller reads the page again afterwards. */
export async function saveOperasi(input: OperasiInput): Promise<void> {
  switch (input.section) {
    case "photo": {
      const { employeeId } = await adminActor();
      if (!employeeId) throw new ServiceError(403, "Masuk dengan akun WAM Anda untuk memoderasi foto, supaya tercatat siapa yang memutuskan.");
      const { section: _section, photoId, ...decision } = input;
      void _section;
      return moderatePhotoBy(employeeId, photoId, decision);
    }
    case "comment": return setComment(input);
    case "acara": return setAcara(input);
    case "task_add": return addTask(input);
    case "task_done": return setTaskDone(input);
    case "task_delete": return deleteTask(input);
  }
}
