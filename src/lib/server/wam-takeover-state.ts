import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { parseMode, parseModuleConfig } from "@/lib/main-wam/settings";
import { isTakeoverActive } from "@/lib/main-wam/takeover";

/*
 * Fast, cached runtime reader for whether WAM 2026 currently replaces Pra WAM at /wam.
 * Intentionally free of "server-only" so src/proxy.ts (and node unit tests) can read it without
 * failing module boundaries. Fails closed (false) on missing env vars or transient errors.
 */

const CACHE_TTL_MS = 3_000;

let cached: { value: boolean; expiresAt: number } | null = null;
let inFlight: Promise<boolean> | null = null;
let clientCache: { key: string; client: SupabaseClient } | null = null;
let testOverride: boolean | null = null;

function privilegedClientOrNull(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !publishable || !secret) return null;
  const key = `${url}\0${secret}`;
  if (clientCache?.key === key) return clientCache.client;
  const client = createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  clientCache = { key, client };
  return client;
}

async function queryTakeoverState(): Promise<boolean> {
  const client = privilegedClientOrNull();
  if (!client) return false;
  try {
    const [{ data: vis, error: visErr }, { data: settings, error: settingsErr }] = await Promise.all([
      client.from("admin_settings").select("main_wam_shown").maybeSingle(),
      client.from("mw_settings").select("mode,module_config").eq("id", true).maybeSingle(),
    ]);
    if (visErr || settingsErr) return false;
    const shown = (vis as { main_wam_shown?: unknown } | null)?.main_wam_shown === true;
    const mode = parseMode((settings as { mode?: unknown } | null)?.mode);
    const moduleConfig = parseModuleConfig((settings as { module_config?: unknown } | null)?.module_config);
    return isTakeoverActive({ shown, mode, replacePraWam: moduleConfig.replacePraWam });
  } catch {
    return false;
  }
}

export async function isPraWamReplaced(): Promise<boolean> {
  if (testOverride !== null) return testOverride;
  const now = Date.now();
  if (cached && cached.expiresAt > now) return cached.value;
  if (!inFlight) {
    inFlight = queryTakeoverState()
      .then(value => {
        cached = { value, expiresAt: Date.now() + CACHE_TTL_MS };
        return value;
      })
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}

export function invalidateWamTakeoverCache(): void {
  cached = null;
  inFlight = null;
}

export function setWamTakeoverForTests(override: boolean | null): void {
  testOverride = override;
  invalidateWamTakeoverCache();
}
