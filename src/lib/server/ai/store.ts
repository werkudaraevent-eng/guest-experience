import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { AI_MIGRATION, AI_PROVIDERS, DEFAULT_AI_EFFORT, normalBaseUrl, type AiEffort, type AiProviderId, type AiProviderPatch, type AiProviderView, type AiSettingsView } from "@/lib/ai/settings";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";

/*
 * Asisten AI (9 Des 2026, docs/rancangan-asisten-ai.md): the providers' keys at rest and the admin's
 * choices, in public.ai_providers (one row per provider). A key is sealed here with AES-256-GCM under a
 * key derived from AI_KEYS_SECRET, or else ADMIN_SESSION_SECRET, so no new setting is needed; when that
 * secret changes, a saved key can no longer be opened and the page asks for it again. Only views without
 * the key leave this file, except usableProviders() and credentialsOf(), which the server's own calls use.
 */

type Env = Record<string, string | undefined>;
type Row = {
  provider: string; api_key: string | null; key_hint: string | null; model: string | null; effort: string | null;
  base_url: string | null; label: string | null; enabled: boolean | null; priority: number | null;
  tested_at: string | null; test_ok: boolean | null; test_note: string | null; updated_at: string | null;
};
/** What a call to a provider needs. Never leaves the server. */
export type AiCredentials = { provider: AiProviderId; apiKey: string; model: string; effort: AiEffort; baseUrl: string; label: string };

const COLUMNS = "provider,api_key,key_hint,model,effort,base_url,label,enabled,priority,tested_at,test_ok,test_note,updated_at";
const db = () => createPrivilegedClient();
const notMigrated = (error: { code?: string; message?: string }) =>
  error.code === "42P01" || error.code === "PGRST205" || error.code === "42703" || error.code === "PGRST204" || /ai_providers/.test(error.message ?? "");
const waiting = () => new ServiceError(503, `Asisten AI menunggu migrasi ${AI_MIGRATION}.`);
const isProvider = (value: string): value is AiProviderId => (AI_PROVIDERS as readonly string[]).includes(value);
const isEffort = (value: unknown): value is AiEffort => value === "none" || value === "low" || value === "medium" || value === "high";

/* ---------- The key at rest ---------- */

function secretOf(env: Env): string {
  const own = env.AI_KEYS_SECRET ?? "", admin = env.ADMIN_SESSION_SECRET ?? "";
  const secret = own.length >= 32 ? own : admin.length >= 32 ? admin : "";
  if (!secret) throw new ServiceError(503, "Server belum disiapkan untuk menyimpan kunci (ADMIN_SESSION_SECRET).");
  return secret;
}
const keyOf = (env: Env) => Buffer.from(hkdfSync("sha256", secretOf(env), "", "journey-ai-provider-key", 32));
const b64 = (data: Buffer) => data.toString("base64url");

/** A key as stored: "v1.<iv>.<tag>.<data>". */
export function sealKey(text: string, env: Env = process.env): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyOf(env), iv);
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return ["v1", b64(iv), b64(cipher.getAuthTag()), b64(data)].join(".");
}

/** The key, or null when it cannot be opened (altered, or sealed under another secret). */
export function openKey(value: string, env: Env = process.env): string | null {
  const [version, iv, tag, data] = value.split(".");
  if (version !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", keyOf(env), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    return null;
  }
}

/** The last 4 characters, the only part of a key the page ever shows. */
export const hintOf = (key: string) => key.slice(-4);

/* ---------- Rows into views ---------- */

const blank = (provider: AiProviderId, priority: number): Row => ({
  provider, api_key: null, key_hint: null, model: "", effort: DEFAULT_AI_EFFORT, base_url: "", label: "", enabled: true,
  priority, tested_at: null, test_ok: null, test_note: null, updated_at: null,
});

/** Every provider once, saved rows first by their priority, then the unsaved ones in the default order. */
export function orderedRows(rows: Row[]): Row[] {
  const saved = rows.filter(row => isProvider(row.provider));
  const all = AI_PROVIDERS.map((provider, index) => saved.find(row => row.provider === provider) ?? blank(provider, 100 + index));
  return all.sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0) || AI_PROVIDERS.indexOf(a.provider as AiProviderId) - AI_PROVIDERS.indexOf(b.provider as AiProviderId));
}

/** A row as the page sees it: never the key itself. */
export function viewOf(row: Row, open: (sealed: string) => string | null): AiProviderView {
  const sealed = row.api_key ?? "";
  return {
    provider: row.provider as AiProviderId,
    hasKey: sealed !== "",
    keyHint: sealed ? row.key_hint ?? null : null,
    keyBroken: sealed !== "" && open(sealed) === null,
    model: row.model ?? "",
    effort: isEffort(row.effort) ? row.effort : DEFAULT_AI_EFFORT,
    enabled: row.enabled ?? true,
    priority: row.priority ?? 0,
    baseUrl: row.base_url ?? "",
    label: row.label ?? "",
    test: row.tested_at ? { at: row.tested_at, ok: !!row.test_ok, note: row.test_note ?? "" } : null,
    updatedAt: row.updated_at,
  };
}

function credentialsFrom(row: Row, open: (sealed: string) => string | null): AiCredentials | null {
  const apiKey = row.api_key ? open(row.api_key) : null;
  if (!apiKey) return null;
  return { provider: row.provider as AiProviderId, apiKey, model: (row.model ?? "").trim(), effort: isEffort(row.effort) ? row.effort : DEFAULT_AI_EFFORT, baseUrl: row.base_url ?? "", label: row.label ?? "" };
}

/** The providers that may answer, top first: switched on, with a readable key, a model and (Lainnya) an address. */
export function usableOf(rows: Row[], open: (sealed: string) => string | null): AiCredentials[] {
  return orderedRows(rows).filter(row => row.enabled ?? true).map(row => credentialsFrom(row, open))
    .filter((item): item is AiCredentials => !!item && item.model !== "" && (item.provider !== "compatible" || item.baseUrl !== ""));
}

/* ---------- The database ---------- */

async function readRows(): Promise<{ rows: Row[]; migrated: boolean }> {
  const { data, error } = await db().from("ai_providers").select(COLUMNS);
  if (error) { if (notMigrated(error)) return { rows: [], migrated: false }; databaseError(error); }
  return { rows: (data ?? []) as Row[], migrated: true };
}

const opener = (env: Env) => (sealed: string) => openKey(sealed, env);

export async function readAiSettings(env: Env = process.env): Promise<AiSettingsView> {
  const { rows, migrated } = await readRows();
  const open = rows.some(row => row.api_key) ? opener(env) : () => null;
  return { providers: orderedRows(rows).map(row => viewOf(row, open)), migrated };
}

/** The providers that may answer now, top first (empty before the migration). */
export async function usableProviders(env: Env = process.env): Promise<AiCredentials[]> {
  const { rows } = await readRows();
  return usableOf(rows, opener(env));
}

/** One provider's saved settings with its key, for a test or the model list, even when switched off. */
export async function credentialsOf(provider: AiProviderId, env: Env = process.env): Promise<AiCredentials> {
  const { rows, migrated } = await readRows();
  if (!migrated) throw waiting();
  const row = rows.find(item => item.provider === provider);
  if (!row?.api_key) throw new ServiceError(409, "Simpan kunci API penyedia ini dulu.");
  const credentials = credentialsFrom(row, opener(env));
  if (!credentials) throw new ServiceError(409, "Kunci tersimpan tidak bisa dibuka lagi. Masukkan ulang kuncinya.");
  return credentials;
}

/** What one change writes. A new key, a new model, or a new address forgets the last test. */
export function rowPatch(patch: AiProviderPatch, env: Env, now: string): Record<string, unknown> {
  const update: Record<string, unknown> = { updated_at: now };
  if (patch.key) { update.api_key = sealKey(patch.key, env); update.key_hint = hintOf(patch.key); }
  if (patch.clearKey) { update.api_key = null; update.key_hint = null; }
  if (patch.model !== undefined) update.model = patch.model;
  if (patch.effort !== undefined) update.effort = patch.effort;
  if (patch.enabled !== undefined) update.enabled = patch.enabled;
  if (patch.baseUrl !== undefined) update.base_url = normalBaseUrl(patch.baseUrl);
  if (patch.label !== undefined) update.label = patch.label;
  if (patch.key || patch.clearKey || patch.model !== undefined || patch.baseUrl !== undefined) { update.tested_at = null; update.test_ok = null; update.test_note = null; }
  return update;
}

export async function saveAiProvider(patch: AiProviderPatch, env: Env = process.env, now = new Date()): Promise<AiSettingsView> {
  const { rows, migrated } = await readRows();
  if (!migrated) throw waiting();
  const update = rowPatch(patch, env, now.toISOString());
  const exists = rows.some(row => row.provider === patch.provider);
  const priority = orderedRows(rows).findIndex(row => row.provider === patch.provider);
  const { error } = exists
    ? await db().from("ai_providers").update(update).eq("provider", patch.provider)
    : await db().from("ai_providers").insert({ provider: patch.provider, priority, ...update });
  if (error) { if (notMigrated(error)) throw waiting(); databaseError(error); }
  return readAiSettings(env);
}

export async function saveAiOrder(order: AiProviderId[], env: Env = process.env, now = new Date()): Promise<AiSettingsView> {
  const { rows, migrated } = await readRows();
  if (!migrated) throw waiting();
  const at = now.toISOString();
  // One update per saved row (never an upsert: a bulk upsert would write null over the other columns).
  const results = await Promise.all(order.map((provider, priority) => rows.some(item => item.provider === provider)
    ? db().from("ai_providers").update({ priority, updated_at: at }).eq("provider", provider)
    : db().from("ai_providers").insert({ ...blank(provider, priority), updated_at: at })));
  const error = results.map(result => result.error).find(Boolean);
  if (error) { if (notMigrated(error)) throw waiting(); databaseError(error); }
  return readAiSettings(env);
}

export async function recordAiTest(provider: AiProviderId, result: { ok: boolean; note: string }, now = new Date()): Promise<void> {
  const { error } = await db().from("ai_providers").update({ tested_at: now.toISOString(), test_ok: result.ok, test_note: result.note.slice(0, 200) }).eq("provider", provider);
  if (error && !notMigrated(error)) databaseError(error);
}
