import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import {
  labCloseNow, labDownloadName, labOpenNow, labPhase, labRowKeys, labRowPattern, LAB_HOURS_KEY, LAB_MIME, parseLabFile, parseLabHours,
  type LabBoard, type LabConfirm, type LabFile, type LabHours, type LabStart, type LabStored, type LabSwitch, type LabTicket, type LabView,
} from "@/lib/main-wam/ai-lab";
import { idAiLab } from "@/lib/main-wam/i18n/id/ai-lab";
import { praWamSecret } from "@/lib/pra-wam/session-token";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { isR2Configured, presignDownload, presignUpload, removeObjects, uploadedStart } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";
import type { MainWamContext } from "./gate";
import { worksheetGroup } from "./pasar";

/*
 * AI Lab's files (src/lib/main-wam/ai-lab.ts), kept without a migration: a row of pw_settings per file, the file itself in
 * private storage. The server agrees a key and size while uploads are open, the browser puts the file there, and the server
 * checks it before listing it. An upload agreed before closing time may still finish (the token's three hours: large files, hotel Wi-Fi).
 */

const TABLE = "pw_settings";
const TOKEN_SECONDS = 3 * 60 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const db = () => createPrivilegedClient();
type Row = { key: string; value: unknown };

/** The opening hours and the files of one kelompok, of all of them (`null`), or of none. */
async function rowsOf(groupId?: string | null): Promise<Row[]> {
  const hours = `key.eq.${LAB_HOURS_KEY}`;
  const { data, error } = await db().from(TABLE).select("key,value").or(groupId === undefined ? hours : `${hours},key.like.${labRowPattern(groupId ?? undefined)}`);
  if (error) databaseError(error);
  return (data ?? []) as Row[];
}

const storedOf = (rows: readonly Row[], groupId: string): (LabStored & { row: string })[] => {
  const keys = labRowKeys(groupId);
  return rows.filter(row => keys.includes(row.key)).flatMap(row => { const file = parseLabFile(row.value); return file ? [{ ...file, row: row.key }] : []; })
    .sort((a, b) => a.at.localeCompare(b.at));
};
const shown = ({ id, name, size, by, at }: LabStored): LabFile => ({ id, name, size, by, at });
const hoursOf = (rows: readonly Row[]): LabHours => parseLabHours(rows.find(row => row.key === LAB_HOURS_KEY)?.value);

/* ── A member ─────────────────────────────────────────────────────────────────────────────────── */

export async function labView(context: MainWamContext, now: Date): Promise<LabView> {
  const group = worksheetGroup(context);
  // Mode demo's sample kelompok has nothing saved.
  const real = group && UUID.test(group.id) ? group : null;
  const rows = await rowsOf(real?.id);
  const hours = hoursOf(rows);
  return { hours, phase: labPhase(hours, now.getTime()), storage: isR2Configured(), mine: group ? { team: group.name, files: real ? storedOf(rows, real.id).map(shown) : [] } : null };
}

/** My kelompok with its files; refused for whoever has none. */
async function member(context: MainWamContext) {
  const group = worksheetGroup(context);
  if (!group || !UUID.test(group.id)) throw new ServiceError(403, idAiLab["srv.lab.members"]);
  const rows = await rowsOf(group.id);
  return { group, hours: hoursOf(rows), files: storedOf(rows, group.id) };
}

const requireOpen = (hours: LabHours, now: Date) => { if (labPhase(hours, now.getTime()) !== "buka") throw new ServiceError(409, idAiLab["srv.lab.shut"]); };
const requireStorage = () => { if (!isR2Configured()) throw new ServiceError(503, idAiLab["lab.noStorage"]); };
const full = () => new ServiceError(409, idAiLab["srv.lab.full"]);
const discard = (key: string) => removeObjects([key]).catch(() => undefined);

function signature(groupId: string, { key, name, size }: { key: string } & LabStart, expires: number): string {
  const secret = praWamSecret();
  if (!secret) throw new ServiceError(503, idAiLab["lab.noStorage"]);
  return createHmac("sha256", secret).update(`mw-ai-lab\0${groupId}\0${key}\0${size}\0${name}\0${expires}`).digest("hex");
}

function agreed(token: string, groupId: string, input: { key: string } & LabStart, now: number): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(signature(groupId, input, expires), "hex"));
}

/** Step one: where to put the file, and a token to list it with. */
export async function startLabUpload(context: MainWamContext, input: LabStart, now: Date): Promise<LabTicket> {
  requireStorage();
  const { group, hours, files } = await member(context);
  requireOpen(hours, now);
  if (files.length >= labRowKeys(group.id).length) throw full();
  const key = `main-wam/ai-lab/${group.id}/${randomUUID()}`;
  const expires = Math.floor(now.getTime() / 1000) + TOKEN_SECONDS;
  return { key, uploadUrl: await presignUpload(key, LAB_MIME, input.size), token: `${expires}.${signature(group.id, { key, ...input }, expires)}` };
}

/** Step two: the file is there, has the agreed size; then it takes the first free row. */
export async function confirmLabUpload(context: MainWamContext, { token, ...input }: LabConfirm, now: Date): Promise<LabView> {
  requireStorage();
  const { group, files } = await member(context);
  if (!agreed(token, group.id, input, now.getTime())) throw new ServiceError(403, idAiLab["srv.lab.unknown"]);
  // The same answer once more (a lost reply, sent again): already listed.
  if (files.some(file => file.key === input.key)) return labView(context, now);
  try {
    await uploadedStart(input.key, input.size);
    const value: LabStored = { id: randomUUID(), name: input.name, size: input.size, by: context.viewer.name, at: now.toISOString(), key: input.key };
    let kept = false;
    for (const row of labRowKeys(group.id).filter(key => !files.some(file => file.row === key))) {
      const { error } = await db().from(TABLE).insert({ key: row, value, updated_at: value.at });
      if (!error) { kept = true; break; }
      // Another member took this row meanwhile: the next one.
      if (error.code !== "23505") databaseError(error);
    }
    if (!kept) throw full();
  } catch (error) { await discard(input.key); throw error; }
  return labView(context, now);
}

/** Only while uploads are open: afterwards what was handed in stays. */
export async function removeLabFile(context: MainWamContext, id: string, now: Date): Promise<LabView> {
  const { hours, files } = await member(context);
  requireOpen(hours, now);
  const file = files.find(item => item.id === id);
  if (file) {
    // `value->>id`: the row may hold another member's newer file by now.
    const { error } = await db().from(TABLE).delete().eq("key", file.row).eq("value->>id", id);
    if (error) databaseError(error);
    if (isR2Configured()) await discard(file.key);
  }
  return labView(context, now);
}

const address = (key: string, filename?: string) => presignDownload(key, { seconds: 300, filename }).catch(() => { throw new ServiceError(503, "Berkas belum dapat dibuka. Coba lagi sebentar."); });

/** A five-minute address of one of my kelompok's files. */
export async function labFileAddress(context: MainWamContext, id: string): Promise<string> {
  requireStorage();
  const file = (await member(context)).files.find(item => item.id === id);
  if (!file) throw new ServiceError(404, idAiLab["srv.lab.gone"]);
  return address(file.key, file.name);
}

/* ── Admin WAM 2026 → AI Lab ──────────────────────────────────────────────────────────────────── */

async function groups(): Promise<{ id: string; number: number; name: string }[]> {
  const { data, error } = await db().from("mw_groups").select("id,number,name").order("number").limit(200);
  if (error) databaseError(error);
  return (data ?? []) as { id: string; number: number; name: string }[];
}

export async function labBoard(now: Date): Promise<LabBoard> {
  const all = await groups();
  const rows = await rowsOf(null);
  const hours = hoursOf(rows);
  return { hours, phase: labPhase(hours, now.getTime()), storage: isR2Configured(), groups: all.map(group => ({ ...group, files: storedOf(rows, group.id).map(shown) })) };
}

export async function setLabHours(hours: LabHours, now: Date): Promise<LabBoard> {
  const { error } = await db().from(TABLE).upsert({ key: LAB_HOURS_KEY, value: hours, updated_at: now.toISOString() }, { onConflict: "key" });
  if (error) databaseError(error);
  return labBoard(now);
}

/** "Buka sekarang" and "Tutup sekarang", in Admin and on the phone of who runs the event. */
export async function switchLab(wanted: LabSwitch, now: Date): Promise<{ board: LabBoard; message: string }> {
  const hours = hoursOf(await rowsOf());
  return wanted === "buka"
    ? { board: await setLabHours(labOpenNow(hours, now), now), message: "Unggah dibuka sekarang." }
    : { board: await setLabHours(labCloseNow(hours, now), now), message: "Unggah ditutup. File yang sudah masuk tetap tersimpan." };
}

/** A five-minute address of any kelompok's file, saved under the kelompok's number. */
export async function labCollectAddress(groupId: string, id: string): Promise<string> {
  requireStorage();
  const group = UUID.test(groupId) ? (await groups()).find(item => item.id === groupId) : undefined;
  const file = group && storedOf(await rowsOf(group.id), group.id).find(item => item.id === id);
  if (!group || !file) throw new ServiceError(404, idAiLab["srv.lab.gone"]);
  return address(file.key, labDownloadName(group.number, file.name));
}
