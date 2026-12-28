import "server-only";
import { after } from "next/server";
import webpush from "web-push";
import { DEFAULT_PUSH_DELIVERY, PUSH_TOPICS, pushTopicInfo, resolvePrefs, shouldPush, type PushDelivery, type PushPayload, type PushPrefs, type PushTopic } from "@/lib/pra-wam/push";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import type { Member } from "./session";

/*
 * Notifikasi di HP (migration 202611080001): every in-app notification is also pushed to the
 * phones a person turned on. Sending never stops what caused it: without the keys, before the
 * migration, or when a push service fails, the in-app notification is still there.
 *
 * Which ones go out (migration 202611080002): each notification has a topic, and only the people
 * whose choices allow that topic now get it (shouldPush: their choice or the default, and quiet
 * hours for the quiet topics). Before that migration everyone has the defaults.
 */

const MIGRATION = "202611080001_pra_wam_push.sql";
const missing = (error: { code?: string; message?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "") || /pw_push_subscriptions/.test(error.message ?? "");

const PREFS_MIGRATION = "202611080002_pra_wam_notification_prefs.sql";
const prefsMissing = (error: { code?: string; message?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "") || /pw_notification_prefs/.test(error.message ?? "");

/** A person's stored choices, cleaned: only known topics that can be switched, with a yes or no. */
function storedPrefs(raw: unknown): PushPrefs {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const prefs: PushPrefs = {};
  for (const topic of PUSH_TOPICS) {
    const value = (raw as Record<string, unknown>)[topic];
    if (!pushTopicInfo[topic].locked && typeof value === "boolean") prefs[topic] = value;
  }
  return prefs;
}

/** The person's own stored choices; null before the migration. Other database errors throw. */
async function ownPrefs(member: Member): Promise<PushPrefs | null> {
  const { data, error } = await createPrivilegedClient().from("pw_notification_prefs").select("push").eq("employee_id", member.id).maybeSingle();
  if (error) { if (prefsMissing(error)) return null; databaseError(error); }
  return storedPrefs(data?.push);
}

/** What applies to the person for every topic (their choice, else the default; Pengumuman always on). */
export async function readPushPrefs(member: Member): Promise<Record<PushTopic, boolean>> {
  return resolvePrefs(await ownPrefs(member));
}

/**
 * Saves the person's choices on top of what they chose before (a topic left out keeps its earlier
 * choice); a locked topic is never stored. Returns what applies now.
 */
export async function savePushPrefs(member: Member, prefs: PushPrefs): Promise<Record<PushTopic, boolean>> {
  const before = await ownPrefs(member);
  if (before === null) throw new ServiceError(503, `Pilihan notifikasi menunggu migrasi ${PREFS_MIGRATION}.`);
  const push = { ...before, ...storedPrefs(prefs) };
  const { error } = await createPrivilegedClient().from("pw_notification_prefs").upsert(
    { employee_id: member.id, push, updated_at: new Date().toISOString() },
    { onConflict: "employee_id" },
  );
  if (error) { if (prefsMissing(error)) throw new ServiceError(503, `Pilihan notifikasi menunggu migrasi ${PREFS_MIGRATION}.`); databaseError(error); }
  return resolvePrefs(push);
}

/**
 * Of these people, who gets a notification of this topic on the phone now. A null topic, or a
 * quiet topic at night, reaches nobody; a locked topic reaches everyone without reading choices.
 * Before the migration everyone has the defaults; on another database error nobody is sent to
 * (the bell still has it).
 */
async function wanting(client: ReturnType<typeof createPrivilegedClient>, ids: string[], topic: PushTopic | null, now: Date): Promise<string[]> {
  if (!topic || !shouldPush(topic, { [topic]: true }, now)) return [];
  if (pushTopicInfo[topic].locked) return ids;
  const prefs = new Map<string, PushPrefs>();
  for (let at = 0; at < ids.length; at += 500) {
    const { data, error } = await client.from("pw_notification_prefs").select("employee_id,push").in("employee_id", ids.slice(at, at + 500));
    if (error) {
      if (prefsMissing(error)) return ids.filter(() => shouldPush(topic, null, now));
      return [];
    }
    for (const row of (data ?? []) as { employee_id: string; push: unknown }[]) prefs.set(row.employee_id, storedPrefs(row.push));
  }
  return ids.filter(id => shouldPush(topic, prefs.get(id) ?? null, now));
}

/** The VAPID keys from the server's environment; null until both are set. */
function vapid(): { publicKey: string; privateKey: string; subject: string } | null {
  const publicKey = process.env.WAM_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.WAM_VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject: process.env.WAM_VAPID_SUBJECT?.trim() || "https://journey.werkudara.group/wam" };
}

/** The public key the browser subscribes with; null while push is not set up on the server. */
export function pushPublicKey(): string | null {
  return vapid()?.publicKey ?? null;
}

/** This phone (or browser) now gets the person's notifications; saving the same phone again only updates it. */
export async function saveSubscription(member: Member, input: { endpoint: string; p256dh: string; auth: string; device: string }): Promise<void> {
  if (!vapid()) throw new ServiceError(503, "Notifikasi HP belum disiapkan di server.");
  const { error } = await createPrivilegedClient().from("pw_push_subscriptions").upsert(
    { employee_id: member.id, endpoint: input.endpoint, p256dh: input.p256dh, auth: input.auth, device: input.device },
    { onConflict: "endpoint" },
  );
  if (error) { if (missing(error)) throw new ServiceError(503, `Notifikasi HP menunggu migrasi ${MIGRATION}.`); databaseError(error); }
}

/** This phone stops getting notifications (only the person's own phone can be removed). */
export async function removeSubscription(member: Member, endpoint: string): Promise<void> {
  const { error } = await createPrivilegedClient().from("pw_push_subscriptions").delete().eq("employee_id", member.id).eq("endpoint", endpoint);
  if (error && !missing(error)) databaseError(error);
}

type Row = { id: string; employee_id: string; endpoint: string; p256dh: string; auth: string };

/** Which of these people have at least one phone with notifications on; empty before the migration or on a database error. */
export async function peopleWithPhone(ids: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  if (!ids.length) return out;
  const client = createPrivilegedClient();
  for (let at = 0; at < ids.length; at += 500) {
    const { data, error } = await client.from("pw_push_subscriptions").select("employee_id").in("employee_id", ids.slice(at, at + 500));
    if (error) return out;
    for (const row of (data ?? []) as { employee_id: string }[]) out.add(row.employee_id);
  }
  return out;
}

/**
 * What a send did. `phones` are devices (a person may have several), `people` the people who had at
 * least one; `withoutPhone` the people who should have got it on the phone but have none (the bell
 * only); `skipped` the people whose own choices or the quiet hours kept it off the phone; `ready` is
 * false while the server has no VAPID keys.
 */
export type PushResult = { sent: number; failed: number; removed: number; phones: number; people: number; withoutPhone: string[]; skipped: number; ready: boolean };
const nothing = (ready: boolean): PushResult => ({ sent: 0, failed: 0, removed: 0, phones: 0, people: 0, withoutPhone: [], skipped: 0, ready });

/** How a send goes out, and the text for one person where it differs from the payload's (their name in it). */
export type PushSend = PushDelivery & { textFor?: (employeeId: string) => Pick<PushPayload, "title" | "body"> };

/**
 * Sends one notification of this topic to every phone of those of these people whose choices allow
 * it now (see wanting). Never throws; says what happened. A phone the push service no longer knows
 * (404 or 410) is removed from the list at once.
 */
export async function sendPush(employeeIds: string[], payload: PushPayload, topic: PushTopic | null, now = new Date(), delivery: PushSend = {}): Promise<PushResult> {
  const keys = vapid();
  if (!keys) return nothing(false);
  const unique = [...new Set(employeeIds)];
  if (!unique.length || !topic) return nothing(true);
  const client = createPrivilegedClient();
  const ids = await wanting(client, unique, topic, now);
  const skipped = unique.length - ids.length;
  if (!ids.length) return { ...nothing(true), skipped };
  const rows: Row[] = [];
  for (let at = 0; at < ids.length; at += 500) {
    const { data, error } = await client.from("pw_push_subscriptions").select("id,employee_id,endpoint,p256dh,auth").in("employee_id", ids.slice(at, at + 500));
    if (error) return { ...nothing(true), skipped };
    rows.push(...((data ?? []) as Row[]));
  }
  const holders = new Set(rows.map(row => row.employee_id));
  const withoutPhone = ids.filter(id => !holders.has(id));
  if (!rows.length) return { ...nothing(true), withoutPhone, skipped };
  const shared = JSON.stringify(payload);
  const { textFor, ...how } = delivery;
  const options = { ...DEFAULT_PUSH_DELIVERY, ...how };
  const results = await Promise.allSettled(rows.map(row => webpush.sendNotification(
    { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
    textFor ? JSON.stringify({ ...payload, ...textFor(row.employee_id) }) : shared,
    { vapidDetails: keys, TTL: options.ttl, urgency: options.urgency, timeout: 8_000 },
  )));
  const gone: string[] = [];
  const delivered: string[] = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") { delivered.push(rows[index].id); return; }
    const status = (result.reason as { statusCode?: number } | undefined)?.statusCode;
    if (status === 404 || status === 410) gone.push(rows[index].id);
  });
  if (gone.length) await client.from("pw_push_subscriptions").delete().in("id", gone);
  if (delivered.length) await client.from("pw_push_subscriptions").update({ last_sent_at: new Date().toISOString() }).in("id", delivered);
  return { sent: delivered.length, failed: rows.length - delivered.length, removed: gone.length, phones: rows.length, people: holders.size, withoutPhone, skipped, ready: true };
}

/**
 * Sends after the response has gone (the person who sent it does not wait for the phones). Where
 * there is no request to wait after, it sends right away.
 */
export async function schedulePush(employeeIds: string[], payload: PushPayload, topic: PushTopic | null, delivery: PushSend = {}): Promise<void> {
  if (!vapid() || !employeeIds.length || !topic) return;
  try {
    after(async () => { await sendPush(employeeIds, payload, topic, new Date(), delivery); });
  } catch {
    await sendPush(employeeIds, payload, topic, new Date(), delivery);
  }
}

/**
 * Sends after `delayMs`, without holding the request: the answer goes out first, the wait and the
 * send happen after it (`after`), so the person can close the app meanwhile ("Tes dengan aplikasi
 * ditutup"). Where there is no request to wait after, it waits and sends here.
 */
export async function scheduleDelayedPush(employeeIds: string[], payload: PushPayload, topic: PushTopic | null, delayMs: number, delivery: PushDelivery = {}): Promise<void> {
  if (!vapid() || !employeeIds.length || !topic) return;
  const run = async () => {
    await new Promise<void>(resolve => { setTimeout(resolve, delayMs); });
    await sendPush(employeeIds, payload, topic, new Date(), delivery);
  };
  try {
    after(run);
  } catch {
    await run();
  }
}
