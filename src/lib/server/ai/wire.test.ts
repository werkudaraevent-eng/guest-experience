import { describe, expect, it } from "vitest";
import { callModel } from "./assistant";
import type { AiCredentials } from "./store";

/*
 * What actually goes over the wire for each provider (no real key, no network): the request is caught
 * and refused, and the test reads its address, key header, image and effort. This pins that the
 * admin's effort reaches each provider in that provider's own words.
 */
async function sent(credentials: AiCredentials) {
  let seen: { url: string; headers: Headers; body: Record<string, unknown> } | null = null;
  const fetcher = (async (input: RequestInfo | URL, init?: RequestInit) => {
    seen = { url: String(input), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body ?? "{}")) };
    return new Response(JSON.stringify({ error: { message: "refused in test" } }), { status: 400, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  await expect(callModel(credentials, { instructions: "Baca angka.", prompt: "Berapa?", images: [{ data: "iVBORw0KGgo=", mediaType: "image/png" }] }, fetcher)).rejects.toThrow();
  if (!seen) throw new Error("nothing sent");
  return seen as { url: string; headers: Headers; body: Record<string, unknown> };
}
const base = { apiKey: "test-key-123456", baseUrl: "", label: "" };
const text = (body: unknown) => JSON.stringify(body);

describe("the request each provider receives", () => {
  it("Claude: the key header, the system prompt, the photo, and the effort", async () => {
    const { url, headers, body } = await sent({ ...base, provider: "anthropic", model: "claude-haiku-5-5", effort: "high" });
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(headers.get("x-api-key")).toBe("test-key-123456");
    expect(text(body.system)).toContain("Baca angka.");
    expect(text(body.messages)).toContain("image/png");
    expect(text(body)).toMatch(/"effort":"high"|"thinking"/);
  });
  it("OpenAI: the Responses API with reasoning effort", async () => {
    const { url, headers, body } = await sent({ ...base, provider: "openai", model: "gpt-5-mini", effort: "low" });
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(headers.get("authorization")).toBe("Bearer test-key-123456");
    expect(body.reasoning).toMatchObject({ effort: "low" });
    expect(text(body.input)).toContain("input_image");
  });
  it("Gemini: the key header and the thinking setting", async () => {
    const { url, headers, body } = await sent({ ...base, provider: "google", model: "gemini-3-flash", effort: "medium" });
    expect(url).toContain("generativelanguage.googleapis.com");
    expect(url).toContain("gemini-3-flash");
    expect(headers.get("x-goog-api-key")).toBe("test-key-123456");
    expect(text(body.generationConfig)).toMatch(/thinking/i);
    expect(text(body.contents)).toContain("image/png");
  });
});

describe("a question with tools and earlier turns", () => {
  it("sends the earlier turns before the question and offers the tools to the provider", async () => {
    let body: Record<string, unknown> = {};
    const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      body = JSON.parse(String(init?.body ?? "{}"));
      return new Response(JSON.stringify({ error: { message: "refused in test" } }), { status: 400, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;
    const { jsonSchema, tool } = await import("ai");
    const tools = { ringkasan: tool({ description: "Ringkasan WAM", inputSchema: jsonSchema<Record<string, unknown>>({ type: "object", properties: {}, additionalProperties: false }), execute: async () => ({}) }) };
    await expect(callModel({ ...base, provider: "anthropic", model: "claude-haiku-5-5", effort: "low" }, {
      instructions: "Jawab dari alat.", prompt: "Dan kemarin?", history: [{ role: "user", text: "Berapa yang hadir?" }, { role: "assistant", text: "Dua belas." }], tools,
    }, fetcher)).rejects.toThrow();
    const messages = body.messages as { role: string }[];
    expect(messages.map(message => message.role)).toEqual(["user", "assistant", "user"]);
    expect(text(messages[0])).toContain("Berapa yang hadir?");
    expect(text(messages[2])).toContain("Dan kemarin?");
    expect(text(body.tools)).toContain("ringkasan");
  });
});

describe("what a question used", () => {
  it("adds up every round of the call, with cached input apart", async () => {
    let round = 0;
    const fetcher = (async () => {
      round += 1;
      const content = round === 1 ? [{ type: "tool_use", id: "t1", name: "ringkasan", input: {} }] : [{ type: "text", text: "Dua belas." }];
      return new Response(JSON.stringify({ id: `m${round}`, type: "message", role: "assistant", model: "claude-sonnet-5-5", content, stop_reason: round === 1 ? "tool_use" : "end_turn", stop_sequence: null,
        usage: { input_tokens: 100 * round, output_tokens: 10 * round, cache_read_input_tokens: 7, cache_creation_input_tokens: 3 } }), { headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;
    const { jsonSchema, tool } = await import("ai");
    const tools = { ringkasan: tool({ description: "Ringkasan WAM", inputSchema: jsonSchema<Record<string, unknown>>({ type: "object", properties: {}, additionalProperties: false }), execute: async () => ({ hadir: 12 }) }) };
    const reply = await callModel({ ...base, provider: "anthropic", model: "claude-sonnet-5-5", effort: "low" }, { instructions: "Jawab dari alat.", prompt: "Berapa?", tools }, fetcher);
    expect(reply).toEqual({ text: "Dua belas.", tokens: { input: 300, cacheRead: 14, cacheWrite: 6, output: 30 } });
  });
});
