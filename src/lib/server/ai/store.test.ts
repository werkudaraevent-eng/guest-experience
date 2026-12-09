import { describe, expect, it } from "vitest";
import { hintOf, openKey, orderedRows, rowPatch, sealKey, usableOf, viewOf } from "./store";

const env = { ADMIN_SESSION_SECRET: "a".repeat(40) };
const row = (patch: Record<string, unknown> = {}) => ({
  provider: "anthropic", api_key: null as string | null, key_hint: null as string | null, model: "claude-haiku-5-5", effort: "low", base_url: "", label: "",
  enabled: true, priority: 0, tested_at: null, test_ok: null, test_note: null, updated_at: "2026-12-09T03:00:00Z", ...patch,
});

describe("a key at rest", () => {
  it("opens with the same secret and not with another, nor when altered", () => {
    const sealed = sealKey("sk-ant-secret-1234", env);
    expect(sealed).toMatch(/^v1\./);
    expect(sealed).not.toContain("secret");
    expect(openKey(sealed, env)).toBe("sk-ant-secret-1234");
    expect(openKey(sealed, { ADMIN_SESSION_SECRET: "b".repeat(40) })).toBeNull();
    expect(openKey(sealed.slice(0, -2) + "xx", env)).toBeNull();
    expect(openKey("plain-text", env)).toBeNull();
  });
  it("prefers AI_KEYS_SECRET, and refuses to seal without a long secret", () => {
    const own = { ...env, AI_KEYS_SECRET: "c".repeat(40) };
    expect(openKey(sealKey("sk-1234567890", own), env)).toBeNull();
    expect(openKey(sealKey("sk-1234567890", own), own)).toBe("sk-1234567890");
    expect(() => sealKey("sk-1234567890", { ADMIN_SESSION_SECRET: "short" })).toThrow(/ADMIN_SESSION_SECRET/);
  });
  it("shows only the last 4 characters", () => expect(hintOf("sk-ant-api03-wxyz")).toBe("wxyz"));
});

describe("rows into what the page sees", () => {
  const open = (sealed: string) => openKey(sealed, env);
  it("never carries the key, and says when it cannot be opened", () => {
    const good = viewOf(row({ api_key: sealKey("sk-ant-secret-1234", env), key_hint: "1234" }), open);
    expect(JSON.stringify(good)).not.toMatch(/secret|v1\./);
    expect(good).toMatchObject({ hasKey: true, keyHint: "1234", keyBroken: false });
    const broken = viewOf(row({ api_key: sealKey("sk-ant-secret-1234", { ADMIN_SESSION_SECRET: "z".repeat(40) }), key_hint: "1234" }), open);
    expect(broken).toMatchObject({ hasKey: true, keyBroken: true });
    expect(viewOf(row(), open)).toMatchObject({ hasKey: false, keyHint: null, keyBroken: false });
  });
  it("lists every provider once: saved ones by priority, then the rest in the default order", () => {
    const rows = orderedRows([row({ provider: "openai", priority: 0 }), row({ provider: "google", priority: 1 })]);
    expect(rows.map(item => item.provider)).toEqual(["openai", "google", "anthropic", "compatible"]);
  });
  it("lets only usable providers answer, top first", () => {
    const sealed = sealKey("sk-real-key-0000", env);
    const usable = usableOf([
      row({ provider: "openai", priority: 0, api_key: sealed, enabled: false }),
      row({ provider: "google", priority: 1, api_key: sealed, model: "" }),
      row({ provider: "compatible", priority: 2, api_key: sealed, model: "deepseek-chat", base_url: "" }),
      row({ provider: "anthropic", priority: 3, api_key: sealed }),
    ], open);
    expect(usable.map(item => [item.provider, item.apiKey])).toEqual([["anthropic", "sk-real-key-0000"]]);
  });
});

describe("one change", () => {
  it("seals a new key with its hint and forgets the last test", () => {
    const patch = rowPatch({ provider: "openai", key: "sk-proj-abcdef9876" }, env, "2026-12-09T04:00:00Z");
    expect(patch.key_hint).toBe("9876");
    expect(openKey(patch.api_key as string, env)).toBe("sk-proj-abcdef9876");
    expect(patch).toMatchObject({ tested_at: null, test_ok: null, test_note: null, updated_at: "2026-12-09T04:00:00Z" });
  });
  it("keeps the test when only the effort or the switch changes, and clears the key on request", () => {
    expect(rowPatch({ provider: "openai", effort: "high", enabled: false }, env, "t")).toEqual({ effort: "high", enabled: false, updated_at: "t" });
    expect(rowPatch({ provider: "openai", clearKey: true }, env, "t")).toMatchObject({ api_key: null, key_hint: null, tested_at: null });
  });
});
