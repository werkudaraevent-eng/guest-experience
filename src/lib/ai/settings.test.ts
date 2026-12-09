import { describe, expect, it } from "vitest";
import { activeOf, aiOrderSchema, aiProviderPatchSchema, aiSettingsPutSchema, baseUrlProblem, isPrivateAddress, isUsable, providerName, type AiProviderView } from "./settings";

const view = (patch: Partial<AiProviderView> = {}): AiProviderView => ({
  provider: "anthropic", hasKey: true, keyHint: "abcd", keyBroken: false, model: "claude-haiku-5-5", effort: "low", enabled: true,
  priority: 0, baseUrl: "", label: "", test: null, updatedAt: null, ...patch,
});

describe("Lainnya: the address the server will call", () => {
  it("takes an https address on the internet", () => {
    expect(baseUrlProblem("https://openrouter.ai/api/v1")).toBeNull();
    expect(baseUrlProblem("https://api.deepseek.com")).toBeNull();
  });
  it("refuses http, credentials, query, and anything local or private", () => {
    expect(baseUrlProblem("http://openrouter.ai/api/v1")).toMatch(/https/);
    expect(baseUrlProblem("https://user:pw@openrouter.ai/api/v1")).toMatch(/nama pengguna/);
    expect(baseUrlProblem("https://openrouter.ai/api/v1?key=1")).toMatch(/tanda tanya/);
    for (const local of ["https://localhost:8080/v1", "https://ollama.local/v1", "https://intranet/v1", "https://metadata.google.internal/v1"]) expect(baseUrlProblem(local)).toMatch(/lokal/);
    for (const inside of ["https://127.0.0.1/v1", "https://10.0.0.5/v1", "https://192.168.1.2/v1", "https://169.254.169.254/latest", "https://172.20.0.1/v1", "https://[::1]/v1", "https://[fd00::1]/v1"]) expect(baseUrlProblem(inside)).toMatch(/jaringan dalam|lokal/);
    expect(baseUrlProblem("openrouter.ai")).toMatch(/alamat lengkap/);
  });
  it("knows private addresses, including IPv4 inside IPv6", () => {
    expect(isPrivateAddress("::ffff:10.1.2.3")).toBe(true);
    expect(isPrivateAddress("100.64.0.1")).toBe(true);
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
    expect(isPrivateAddress("2606:4700::1111")).toBe(false);
  });
});

describe("what the page may send", () => {
  it("accepts a change of only some fields, and trims the address's trailing slash", () => {
    const parsed = aiProviderPatchSchema.parse({ provider: "compatible", baseUrl: "https://openrouter.ai/api/v1/", label: " OpenRouter " });
    expect(parsed).toEqual({ provider: "compatible", baseUrl: "https://openrouter.ai/api/v1", label: "OpenRouter" });
  });
  it("refuses a short or spaced key, a strange model name, an unknown effort, and a private address", () => {
    expect(aiProviderPatchSchema.safeParse({ provider: "openai", key: "sk-1" }).success).toBe(false);
    expect(aiProviderPatchSchema.safeParse({ provider: "openai", key: "sk-abc def ghi" }).success).toBe(false);
    expect(aiProviderPatchSchema.safeParse({ provider: "openai", model: "gpt; drop" }).success).toBe(false);
    expect(aiProviderPatchSchema.safeParse({ provider: "openai", effort: "max" }).success).toBe(false);
    const inside = aiProviderPatchSchema.safeParse({ provider: "compatible", baseUrl: "https://10.0.0.1/v1" });
    expect(inside.success).toBe(false);
    expect(inside.error?.issues[0].message).toMatch(/jaringan dalam/);
    expect(aiProviderPatchSchema.safeParse({ provider: "openai", key: "sk-12345678", clearKey: true }).success).toBe(false);
  });
  it("takes a new order only with every provider once", () => {
    expect(aiOrderSchema.safeParse({ order: ["google", "anthropic", "openai", "compatible"] }).success).toBe(true);
    expect(aiOrderSchema.safeParse({ order: ["google", "google", "openai", "compatible"] }).success).toBe(false);
    expect(aiOrderSchema.safeParse({ order: ["google"] }).success).toBe(false);
    expect("order" in aiSettingsPutSchema.parse({ order: ["google", "anthropic", "openai", "compatible"] })).toBe(true);
  });
});

describe("which provider answers", () => {
  it("is the first one switched on, with a readable key and a model (and Lainnya an address)", () => {
    const providers = [
      view({ provider: "anthropic", enabled: false }),
      view({ provider: "google", keyBroken: true }),
      view({ provider: "compatible", baseUrl: "" }),
      view({ provider: "openai", model: "gpt-x" }),
    ];
    expect(providers.map(isUsable)).toEqual([false, false, false, true]);
    expect(activeOf({ providers, migrated: true })?.provider).toBe("openai");
    expect(activeOf({ providers: [view({ hasKey: false })], migrated: true })).toBeNull();
  });
  it("names Lainnya by the admin's own name for it", () => {
    expect(providerName(view({ provider: "compatible", label: "OpenRouter" }))).toBe("OpenRouter");
    expect(providerName(view({ provider: "compatible", label: " " }))).toBe("Lainnya");
    expect(providerName(view({ provider: "google" }))).toBe("Gemini");
  });
});
