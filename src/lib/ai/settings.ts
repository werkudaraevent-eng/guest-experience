import { z } from "zod";

/*
 * Asisten AI (9 Des 2026, docs/rancangan-asisten-ai.md): what the browser and the server share about the
 * AI providers the super admin sets up. No key is ever part of a view: the browser only learns whether a
 * key is saved and its last 4 characters.
 */

export const AI_PROVIDERS = ["anthropic", "google", "openai", "compatible"] as const;
export type AiProviderId = (typeof AI_PROVIDERS)[number];

/** The AI SDK's portable `reasoning` values the admin may pick, cheapest first. */
export const AI_EFFORTS = ["none", "low", "medium", "high"] as const;
export type AiEffort = (typeof AI_EFFORTS)[number];
export const DEFAULT_AI_EFFORT: AiEffort = "low";

export const AI_MIGRATION = "202612090002_ai_providers.sql";

export const aiProviderInfo: Record<AiProviderId, { name: string; maker: string; keyPlaceholder: string; keyUrl: string | null; keyPlace: string }> = {
  anthropic: { name: "Claude", maker: "Anthropic", keyPlaceholder: "sk-ant-...", keyUrl: "https://platform.claude.com/settings/keys", keyPlace: "Claude Console" },
  google: { name: "Gemini", maker: "Google", keyPlaceholder: "AIza...", keyUrl: "https://aistudio.google.com/apikey", keyPlace: "Google AI Studio" },
  openai: { name: "OpenAI", maker: "OpenAI", keyPlaceholder: "sk-...", keyUrl: "https://platform.openai.com/api-keys", keyPlace: "OpenAI Platform" },
  compatible: { name: "Lainnya", maker: "Kompatibel OpenAI (OpenRouter, DeepSeek, Groq, dll.)", keyPlaceholder: "Kunci dari penyedia itu", keyUrl: null, keyPlace: "" },
};

export const aiEffortInfo: Record<AiEffort, { label: string; hint: string }> = {
  none: { label: "Langsung", hint: "Tanpa berpikir panjang. Paling cepat dan murah, cocok untuk membaca angka atau teks yang jelas." },
  low: { label: "Hemat", hint: "Berpikir singkat. Cukup untuk kebanyakan cek foto." },
  medium: { label: "Seimbang", hint: "Berpikir lebih lama, untuk foto yang perlu dinilai." },
  high: { label: "Teliti", hint: "Untuk kasus sulit. Paling lambat dan paling mahal." },
};

/** One provider as the admin page sees it. */
export type AiProviderView = {
  provider: AiProviderId;
  hasKey: boolean;
  /** The saved key's last 4 characters. */
  keyHint: string | null;
  /** A key is saved but the server cannot open it (its secret changed): enter it again. */
  keyBroken: boolean;
  model: string;
  effort: AiEffort;
  enabled: boolean;
  priority: number;
  /** Lainnya only. */
  baseUrl: string;
  label: string;
  test: { at: string; ok: boolean; note: string } | null;
  updatedAt: string | null;
};

export type AiSettingsView = {
  /** In priority order: the first usable one answers, the rest are fallbacks. */
  providers: AiProviderView[];
  migrated: boolean;
};

/** Ready to answer: switched on, with a readable key, a model, and (Lainnya) an address. */
export const isUsable = (view: AiProviderView) =>
  view.enabled && view.hasKey && !view.keyBroken && view.model.trim() !== "" && (view.provider !== "compatible" || view.baseUrl !== "");

export const activeOf = (settings: AiSettingsView) => settings.providers.find(isUsable) ?? null;

/** The provider's display name; Lainnya shows the admin's own name for it when there is one. */
export const providerName = (view: Pick<AiProviderView, "provider" | "label">) =>
  view.provider === "compatible" && view.label.trim() ? view.label.trim() : aiProviderInfo[view.provider].name;

const PRIVATE_V4 = [/^0\./, /^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^22[4-9]\./, /^2[3-5]\d\./];

/** True for an address the server must never call for the admin: loopback, private, link-local, multicast. */
export function isPrivateAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, "").toLowerCase();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) return PRIVATE_V4.some(pattern => pattern.test(ip));
  if (!ip.includes(":")) return false;
  const mapped = ip.match(/^::ffff:(\d{1,3}(\.\d{1,3}){3})$/);
  if (mapped) return isPrivateAddress(mapped[1]);
  return ip === "::" || ip === "::1" || /^f[cd]/.test(ip) || /^fe[89ab]/.test(ip) || /^ff/.test(ip);
}

/**
 * Why a Lainnya address cannot be used, or null. It must be https, carry no user or password, and not
 * point at this server's own network (the server calls it, so a private address would let the admin
 * page reach inside). The server checks the resolved addresses again before each call.
 */
export function baseUrlProblem(value: string): string | null {
  let url: URL;
  try { url = new URL(value); } catch { return "Tulis alamat lengkap, misalnya https://openrouter.ai/api/v1."; }
  if (url.protocol !== "https:") return "Alamat API harus diawali https://.";
  if (url.username || url.password) return "Alamat API tidak boleh memuat nama pengguna atau sandi.";
  if (url.search || url.hash) return "Alamat API tanpa tanda tanya (?) atau pagar (#).";
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".") && !host.includes(":")) return "Alamat API harus alamat internet, bukan alamat lokal.";
  if (isPrivateAddress(host)) return "Alamat API harus alamat internet, bukan alamat jaringan dalam.";
  return null;
}

/** The address as stored: without the trailing slash. */
export const normalBaseUrl = (value: string) => value.trim().replace(/\/+$/, "");

const MODEL_PATTERN = /^[A-Za-z0-9][\w.:/@+-]*$/;

/** One provider's change: only what is given changes. A new key replaces the old one; clearKey removes it. */
export const aiProviderPatchSchema = z.object({
  provider: z.enum(AI_PROVIDERS),
  key: z.string().trim().min(8, "Kunci API terlalu pendek. Salin utuh dari halaman penyedia.").max(500, "Kunci API terlalu panjang.")
    .regex(/^\S+$/, "Kunci API tidak boleh berisi spasi.").optional(),
  clearKey: z.literal(true).optional(),
  model: z.string().trim().max(120, "Nama model terlalu panjang.").refine(value => value === "" || MODEL_PATTERN.test(value), "Nama model hanya huruf, angka, dan . _ - : / @ +.").optional(),
  effort: z.enum(AI_EFFORTS).optional(),
  enabled: z.boolean().optional(),
  baseUrl: z.string().trim().max(300, "Alamat API terlalu panjang.").transform(normalBaseUrl).superRefine((value, context) => {
    const problem = value === "" ? null : baseUrlProblem(value);
    if (problem) context.addIssue({ code: "custom", message: problem });
  }).optional(),
  label: z.string().trim().max(40, "Nama paling banyak 40 karakter.").optional(),
}).refine(patch => !(patch.key && patch.clearKey), "Pilih salah satu: ganti kunci atau hapus kunci.");
export type AiProviderPatch = z.infer<typeof aiProviderPatchSchema>;

/** The new order of every provider, top first. */
export const aiOrderSchema = z.object({
  order: z.array(z.enum(AI_PROVIDERS)).length(AI_PROVIDERS.length)
    .refine(order => new Set(order).size === AI_PROVIDERS.length, "Urutan harus memuat setiap penyedia sekali."),
});

export const aiSettingsPutSchema = z.union([aiOrderSchema, aiProviderPatchSchema]);
export const aiTestSchema = z.object({ provider: z.enum(AI_PROVIDERS) });
