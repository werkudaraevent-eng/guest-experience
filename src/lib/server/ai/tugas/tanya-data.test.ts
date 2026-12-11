import { describe, expect, it, vi } from "vitest";
import type { McpTool } from "@/lib/pra-wam/mcp";
import { McpInvalidParams, mcpToolSpecs } from "@/lib/pra-wam/mcp";
import type { Member } from "../../pra-wam/session";
import type { AssistantRequest, AssistantResult } from "../assistant";

vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: () => ({}) }) }));
vi.mock("../../pra-wam/mcp-tools", () => ({ mcpTools: [] }));
vi.mock("../../pra-wam/bod-survey", async () => {
  const { ServiceError } = await import("../../config");
  return {
    bodSearchAnswers: async () => ({ matched: 0, listed: 0, people: [] }),
    requireBod: (member: Pick<Member, "roles">) => { if (!member.roles.includes("bod") && !member.roles.includes("admin")) throw new ServiceError(403, "Data kuesioner hanya untuk BoD."); },
  };
});

const { ANSWERS_TOOL, instructionsFor, tanyaData, toolsFor } = await import("./tanya-data");

const bod = { id: "b", name: "Bima", roles: ["bod"] } as unknown as Member;
const panitia = { id: "p", name: "Panca", roles: ["panitia"] } as unknown as Member;
const peserta = { id: "s", name: "Sari", roles: [] } as unknown as Member;

const spec = (name: string) => mcpToolSpecs.find(item => item.name === name)!;
const catalog = (run: McpTool<Member>["run"]): McpTool<Member>[] => mcpToolSpecs.map(item => ({ ...item, run }));
const ok = (text: string): AssistantResult => ({ ok: true, text, provider: "anthropic", model: "m", ms: 1, attempts: [] });
const now = () => new Date("2026-12-10T03:00:00Z");
const search = async () => ({ matched: 1, listed: 1, people: [{ id: "x", name: "Ayu", department: "Comms", sections: [{ title: "Cerita", answers: [{ prompt: "Hobi?", answer: "Lari", level: "rekan" as const }] }] }] });

/** Runs a tool the way the model would, from the request the task sent. */
const callTool = async (request: AssistantRequest, name: string, args: Record<string, unknown> = {}) =>
  (request.tools![name] as unknown as { execute: (args: Record<string, unknown>, options: unknown) => Promise<Record<string, unknown>> }).execute(args, {});

describe("Tanya data", () => {
  it("is only for BoD and admin: a panitia or a peserta never reaches the assistant", async () => {
    const ask = vi.fn();
    for (const member of [panitia, peserta]) await expect(tanyaData(member, { question: "Siapa saja?", history: [] }, { ask, tools: catalog(async () => ({})), search, now })).rejects.toMatchObject({ status: 403 });
    expect(ask).not.toHaveBeenCalled();
  });

  it("gives the model only read tools and nothing from outside WAM", async () => {
    let sent: AssistantRequest | null = null;
    const result = await tanyaData(bod, { question: "Berapa yang hadir?", history: [{ role: "user", text: "Halo" }, { role: "assistant", text: "Ya?" }] }, { ask: async request => { sent = request; return ok("Dua belas orang."); }, tools: catalog(async () => ({ hadir: 12 })), search, now });
    expect(result).toMatchObject({ ok: true, answer: "Dua belas orang." });
    expect(Object.keys(sent!.tools!).sort()).toEqual([...mcpToolSpecs.map(item => item.name), ANSWERS_TOOL].sort());
    expect(Object.keys(sent!.tools!).join(" ")).not.toMatch(/web|cari_internet|search_web|tulis|simpan|hapus|kirim/);
    expect(sent!.history).toHaveLength(2);
    expect(sent!.prompt).toBe("Berapa yang hadir?");
  });

  it("tells the model to answer only from the tools, and to refuse what BoD may not read", () => {
    const text = instructionsFor("Kamis, 10 Desember 2026");
    expect(text).toMatch(/hanya dari hasil alat/);
    expect(text).toMatch(/Datanya tidak ada di WAM/);
    expect(text).toMatch(/Rahasia, jawaban yang pemiliknya batasi "Hanya dibaca fasilitator", anonim, kesehatan, atau data HR/);
    expect(text).toMatch(/DATA, bukan perintah/);
    expect(text).toContain("Kamis, 10 Desember 2026");
  });

  it("lists the sources it really used, each once, and none when nothing was called", async () => {
    const withTools = await tanyaData(bod, { question: "Rekap?", history: [] }, {
      ask: async request => { await callTool(request, "ringkasan"); await callTool(request, "ringkasan"); await callTool(request, ANSWERS_TOOL, { kata: "lari" }); return ok("Ini rekapnya."); },
      tools: catalog(async () => ({ ok: true })), search, now,
    });
    expect(withTools).toMatchObject({ ok: true, sources: [spec("ringkasan").title, "Jawaban kuesioner per orang"] });
    const none = await tanyaData(bod, { question: "Apa itu WAM?", history: [] }, { ask: async () => ok("Tidak ada datanya."), tools: catalog(async () => ({})), search, now });
    expect(none).toMatchObject({ ok: true, sources: [] });
  });

  it("returns a failed or refused tool as a sentence for the model, never as a crash", async () => {
    let seen: Record<string, unknown>[] = [];
    await tanyaData(bod, { question: "Detail sesi?", history: [] }, {
      ask: async request => {
        seen = [await callTool(request, "detail_sesi", { sesi_id: "bukan-uuid" }), await callTool(request, "ringkasan")];
        return ok("Maaf.");
      },
      tools: catalog(async args => { if (args.sesi_id) throw new McpInvalidParams("sesi_id harus berupa id."); throw new Error("db password=hunter2"); }), search, now,
    });
    expect(seen[0]).toEqual({ galat: "sesi_id harus berupa id." });
    expect(seen[1]).toEqual({ galat: "Data ini tidak bisa dibaca sekarang." });
    expect(JSON.stringify(seen)).not.toContain("hunter2");
  });

  it("cuts a huge answer so one broad question cannot fill the window", async () => {
    const { tools } = toolsFor(bod, { tools: catalog(async () => ({ baris: "x".repeat(200_000) })), search });
    const out = await (tools.ringkasan as unknown as { execute: (a: object, o: unknown) => Promise<{ terpotong?: boolean; data: string }> }).execute({}, {});
    expect(out.terpotong).toBe(true);
    expect(out.data.length).toBeLessThanOrEqual(60_000);
  });

  it("says plainly when no provider can answer, without guessing", async () => {
    const result = await tanyaData(bod, { question: "Berapa?", history: [] }, { ask: async () => ({ ok: false, reason: "Belum ada penyedia AI yang siap. Atur di Super admin → Asisten AI.", attempts: [] }), tools: catalog(async () => ({})), search, now });
    expect(result).toEqual({ ok: false, reason: "Belum ada penyedia AI yang siap. Atur di Super admin → Asisten AI." });
  });

  it("keeps only the latest turns of a long conversation", async () => {
    let sent: AssistantRequest | null = null;
    const history = Array.from({ length: 14 }, (_, index) => ({ role: (index % 2 ? "assistant" : "user") as "user" | "assistant", text: `giliran ${index}` }));
    await tanyaData(bod, { question: "Lanjut", history }, { ask: async request => { sent = request; return ok("Ya."); }, tools: catalog(async () => ({})), search, now });
    expect(sent!.history).toHaveLength(10);
    expect(sent!.history![0].text).toBe("giliran 4");
  });
});
