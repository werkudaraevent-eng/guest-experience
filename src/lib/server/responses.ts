import "server-only";
import { createHash } from "node:crypto";
import type { FeedbackRecord, PageResult, RsvpRecord } from "@/lib/types";
import type { AdminRsvpEdit, AdminRsvpInput } from "@/lib/validation";
import { createPrivilegedClient } from "./supabase/admin";
import { databaseError } from "./http";
import { readAllPages, withRange } from "./postgrest";
import { ServiceError } from "./config";
import { accessText, foodText } from "@/lib/rsvp-labels";

export const PAGE_SIZE = 25;
const baseRsvpFields = "id,event_id,invitation_id,name,organization,attendance,phone,email,has_allergy,allergy_details,created_at,updated_at";
const needsFields = "party_size,companion_names,dietary,dietary_other,access,access_other,photo_opt_out,whatsapp_consent";

let needsCheck: { ready: boolean; at: number } | null = null;
/**
 * Whether 202610200004 (party size and needs) is applied. Until it is, the guest form keeps the
 * single allergy question, so no answer is silently dropped. A positive answer is kept; a
 * negative one is checked again after a minute.
 */
export async function rsvpNeedsReady(): Promise<boolean> {
  if (needsCheck && (needsCheck.ready || Date.now() - needsCheck.at < 60_000)) return needsCheck.ready;
  let ready = false;
  try { ready = !(await createPrivilegedClient().from("rsvps").select("party_size").limit(0)).error; } catch { ready = false; }
  needsCheck = { ready, at: Date.now() };
  return ready;
}
let partyCheck: { max: number; at: number } | null = null;
/**
 * How many people one general-link confirmation may cover: 10 once 202610270002 is applied,
 * otherwise 1 (the older submit_rsvp refuses a party). Cached like rsvpNeedsReady.
 */
export async function openPartyMax(): Promise<number> {
  if (partyCheck && (partyCheck.max > 1 || Date.now() - partyCheck.at < 60_000)) return partyCheck.max;
  let max = 1;
  try {
    const { data, error } = await createPrivilegedClient().rpc("open_rsvp_party_max");
    if (!error && typeof data === "number" && data > 1) max = Math.min(10, data);
  } catch { max = 1; }
  partyCheck = { max, at: Date.now() };
  return max;
}

export const SOURCE_MIGRATION = "202612080001_rsvp_admin_entry.sql";
let sourceCheck: { ready: boolean; at: number } | null = null;
/** Whether 202612080001 (answers entered by the committee) is applied. Cached like rsvpNeedsReady. */
export async function rsvpSourceReady(): Promise<boolean> {
  if (sourceCheck && (sourceCheck.ready || Date.now() - sourceCheck.at < 60_000)) return sourceCheck.ready;
  let ready = false;
  try { ready = !(await createPrivilegedClient().from("rsvps").select("source").limit(0)).error; } catch { ready = false; }
  sourceCheck = { ready, at: Date.now() };
  return ready;
}

export async function rsvpFields() {
  const [needs, source] = await Promise.all([rsvpNeedsReady(), rsvpSourceReady()]);
  return `${baseRsvpFields}${needs ? `,${needsFields}` : ""}${source ? ",source" : ""}`;
}

/** Binds an idempotency key to one exact payload, so a replayed key with different content is rejected. */
export function payloadHash(payload: unknown) {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

export async function submitPublicResponse(kind: "rsvp" | "feedback", slug: string, payload: Record<string, unknown>) {
  const { data, error } = await createPrivilegedClient().rpc(kind === "rsvp" ? "submit_rsvp" : "submit_feedback", { p_slug: slug, p_payload: payload, p_hash: payloadHash(payload) });
  if (error) databaseError(error);
  if (typeof data !== "string") throw new ServiceError(503, "Jawaban belum dapat dipastikan tersimpan. Coba kirim kembali.");
  return { id: data };
}

export async function submitInvitationResponse(slug: string, token: string, payload: Record<string, unknown>) {
  const { data, error } = await createPrivilegedClient().rpc("submit_invitation_rsvp", { p_slug: slug, p_token: token, p_payload: payload, p_hash: payloadHash(payload) });
  if (error) databaseError(error);
  if (typeof data !== "string") throw new ServiceError(503, "Jawaban belum dapat dipastikan tersimpan. Coba kirim kembali.");
  return { id: data };
}

async function eventExists(client: Awaited<ReturnType<typeof createPrivilegedClient>>, eventId: string) {
  const { data, error } = await client.from("events").select("id").eq("id", eventId).maybeSingle();
  if (error) databaseError(error);
  if (!data) throw new ServiceError(404, "Acara tidak ditemukan.");
}

/**
 * "Tambah jawaban": an answer the committee records for a guest (source "admin"). Tied to a guest on
 * the invitation list when `invitation_id` is given, so that guest shows as answered there. The same
 * key sent twice (a double tap) returns the answer already saved.
 */
export async function addAdminRsvp(eventId: string, input: AdminRsvpInput): Promise<RsvpRecord> {
  const client = createPrivilegedClient();
  await eventExists(client, eventId);
  if (!(await rsvpNeedsReady())) throw new ServiceError(503, "Tambah jawaban menunggu migrasi 202610200004_rsvp_needs.sql.");
  if (!(await rsvpSourceReady())) throw new ServiceError(503, `Tambah jawaban menunggu migrasi ${SOURCE_MIGRATION}. Terapkan di Supabase, lalu muat ulang halaman.`);
  const fields = await rsvpFields();
  const saved = async () => {
    const { data, error } = await client.from("rsvps").select(fields).eq("event_id", eventId).eq("idempotency_key", input.idempotency_key).maybeSingle();
    if (error) databaseError(error);
    return data as unknown as RsvpRecord | null;
  };
  if (input.invitation_id) {
    const { data, error } = await client.from("event_invitations").select("id,active").eq("event_id", eventId).eq("id", input.invitation_id).maybeSingle();
    if (error) databaseError(error);
    if (!data) throw new ServiceError(404, "Tamu tidak ditemukan di daftar undangan. Muat ulang halaman.");
    if (!data.active) throw new ServiceError(409, "Tautan tamu ini sudah dicabut. Pilih Bukan dari daftar, atau terbitkan tautan baru di Daftar tamu.");
  }
  const { idempotency_key, invitation_id, ...answer } = input;
  const { data, error } = await client.from("rsvps").insert({
    ...answer, event_id: eventId, invitation_id, email: "", companion_names: [], photo_opt_out: false, whatsapp_consent: false,
    source: "admin", idempotency_key, request_hash: payloadHash(input),
  }).select(fields).single();
  if (error) {
    if (error.code === "23505") {
      const again = await saved();
      if (again) return again;
      throw new ServiceError(409, "Tamu ini sudah menjawab. Cari namanya di daftar RSVP.");
    }
    databaseError(error);
  }
  return data as unknown as RsvpRecord;
}

const notCommittee = () => new ServiceError(409, "Jawaban ini sekarang diisi tamu sendiri lewat tautannya, jadi tidak bisa diubah atau dihapus panitia. Muat ulang halaman.");

/** The committee's own answer, or why it cannot be changed: missing, or the guest's own. */
async function committeeAnswer(client: ReturnType<typeof createPrivilegedClient>, eventId: string, rsvpId: string) {
  if (!(await rsvpSourceReady())) throw new ServiceError(503, `Ubah jawaban menunggu migrasi ${SOURCE_MIGRATION}.`);
  const { data, error } = await client.from("rsvps").select("id,source").eq("event_id", eventId).eq("id", rsvpId).maybeSingle();
  if (error) databaseError(error);
  if (!data) throw new ServiceError(404, "Jawaban tidak ditemukan. Mungkin sudah dihapus; muat ulang halaman.");
  if (data.source !== "admin") throw notCommittee();
}

/**
 * "Ubah jawaban": only an answer the committee entered. Its key, hash and link to the invitation
 * list stay, so the trigger of 202612080001 keeps it marked as the committee's. Refused when the
 * guest has answered through their own link in the meantime.
 */
export async function updateAdminRsvp(eventId: string, rsvpId: string, input: AdminRsvpEdit): Promise<RsvpRecord> {
  const client = createPrivilegedClient();
  await committeeAnswer(client, eventId, rsvpId);
  const { data, error } = await client.from("rsvps").update({ ...input, updated_at: new Date().toISOString() })
    .eq("event_id", eventId).eq("id", rsvpId).eq("source", "admin").select(await rsvpFields()).maybeSingle();
  if (error) databaseError(error);
  if (!data) throw notCommittee();
  return data as unknown as RsvpRecord;
}

/** "Hapus jawaban": only an answer the committee entered. Its entry ticket goes with it. */
export async function deleteAdminRsvp(eventId: string, rsvpId: string): Promise<void> {
  const client = createPrivilegedClient();
  await committeeAnswer(client, eventId, rsvpId);
  const { data, error } = await client.from("rsvps").delete().eq("event_id", eventId).eq("id", rsvpId).eq("source", "admin").select("id");
  if (error) databaseError(error);
  if (!data?.length) throw notCommittee();
}

export async function listRsvps(eventId: string, options: { page: number; attendance?: "yes" | "no"; q?: string }): Promise<PageResult<RsvpRecord>> {
  const client = await createPrivilegedClient();
  await eventExists(client, eventId);
  const page = Math.max(1, options.page);
  let query = client.from("rsvps").select(await rsvpFields(), { count: "exact" }).eq("event_id", eventId);
  if (options.attendance) query = query.eq("attendance", options.attendance);
  // Escaped so a search term cannot alter the filter expression.
  if (options.q) { const term = options.q.replace(/[\\%_,()]/g, ch => `\\${ch}`); query = query.or(`name.ilike.%${term}%,organization.ilike.%${term}%`); }
  const { data, error, count } = await query.order("created_at", { ascending: false }).order("id", { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (error) databaseError(error);
  return { items: (data ?? []) as unknown as RsvpRecord[], total: count ?? 0, page, pageSize: PAGE_SIZE };
}

export async function listAllRsvps(eventId: string): Promise<RsvpRecord[]> {
  const client = await createPrivilegedClient();
  await eventExists(client, eventId);
  const fields = await rsvpFields();
  const { data, error } = await readAllPages((from, to) =>
    withRange(client.from("rsvps").select(fields).eq("event_id", eventId).order("created_at", { ascending: false }).order("id", { ascending: false }), from, to));
  if (error) databaseError({ message: error.message ?? "", code: error.code });
  return (data ?? []) as unknown as RsvpRecord[];
}

export async function listFeedback(eventId: string, page: number): Promise<PageResult<FeedbackRecord>> {
  const client = await createPrivilegedClient();
  await eventExists(client, eventId);
  const current = Math.max(1, page);
  const { data, error, count } = await client.from("feedback_submissions").select("id,event_id,created_at,feedback_answers(question_id,value)", { count: "exact" }).eq("event_id", eventId).order("created_at", { ascending: false }).order("id", { ascending: false }).range((current - 1) * PAGE_SIZE, current * PAGE_SIZE - 1);
  if (error) databaseError(error);
  const { data: questions, error: questionError } = await client.from("feedback_questions").select("id,label,sort_order").eq("event_id", eventId);
  if (questionError) databaseError(questionError);
  const labels = new Map((questions ?? []).map(q => [q.id as string, { label: q.label as string, sort: q.sort_order as number }]));
  const rows = (data ?? []) as { id: string; event_id: string; created_at: string; feedback_answers: { question_id: string; value: string }[] }[];
  return {
    items: rows.map(row => ({
      id: row.id, event_id: row.event_id, created_at: row.created_at,
      answers: [...row.feedback_answers]
        .sort((a, b) => (labels.get(a.question_id)?.sort ?? 0) - (labels.get(b.question_id)?.sort ?? 0))
        .map(answer => ({ question_id: answer.question_id, label: labels.get(answer.question_id)?.label ?? "Pertanyaan dihapus", value: answer.value })),
    })),
    total: count ?? 0, page: current, pageSize: PAGE_SIZE,
  };
}

/** Prefixes spreadsheet-interpreted characters so an exported cell is never evaluated as a formula. */
export function csvCell(value: string) {
  const text = value.replace(/\r\n|\r|\n/g, " ");
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}

export function rsvpCsv(rows: RsvpRecord[]) {
  const header = ["Waktu", "Nama", "Instansi", "Kehadiran", "Jumlah orang", "Nama pendamping", "Telepon", "Boleh dihubungi WA", "Email", "Alergi", "Catatan alergi", "Makanan", "Akses", "Jangan tampilkan foto", "Jenis RSVP", "Terakhir diperbarui"];
  const yesNo = (value: boolean | undefined) => value ? "Ya" : "Tidak";
  const lines = rows.map(row => [row.created_at, row.name, row.organization, row.attendance === "yes" ? "Hadir" : "Tidak hadir",
    row.attendance === "yes" ? String(row.party_size ?? 1) : "0", (row.companion_names ?? []).join(", "), row.phone, yesNo(row.whatsapp_consent), row.email,
    row.has_allergy ? "Ada" : "Tidak ada", row.allergy_details, foodText(row), accessText(row), yesNo(row.photo_opt_out),
    `${row.invitation_id ? "Personal" : "Umum"}${row.source === "admin" ? " (diisi panitia)" : ""}`, row.updated_at ?? row.created_at].map(csvCell).join(","));
  return `﻿${[header.map(csvCell).join(","), ...lines].join("\r\n")}\r\n`;
}
