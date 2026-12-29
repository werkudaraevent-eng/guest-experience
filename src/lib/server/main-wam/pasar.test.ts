import { beforeEach, describe, expect, it, vi } from "vitest";
import { isPasarSession, PASAR_QUESTIONS, pasarKey, pasarSaveSchema } from "@/lib/main-wam/pasar";
import { idPasar } from "@/lib/main-wam/i18n/id/pasar";
import { enPasar } from "@/lib/main-wam/i18n/en/pasar";
import { callsOf, fake, newRequest } from "./fake-db.test-helper";

/* The worksheet of The Pasar Loop + AI Lab: one per kelompok, nothing lost between members, closed with the spill. Made-up kelompok. */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
const spill = vi.hoisted(() => ({ closed: false }));
vi.mock("./spill", () => ({ spillNow: async () => (spill.closed ? { texts: {} } : undefined) }));

const { pasarAccess, pasarSheet, requirePasar, savePasar } = await import("./pasar");
type Context = Parameters<typeof pasarSheet>[0];

const [A, B] = ["1", "2"].map(n => `0000000a-0000-4000-8000-00000000000${n}`);
const who = (over: Record<string, unknown> = {}) => ({ viewer: { id: "p1", roles: [], department: "Contoh", group: { id: A, number: 1, name: "Tim 1", coordinator: false }, ...over } }) as unknown as Context;
let rows = new Map<string, { key: string; value: unknown; updated_at: string }>();
const NOW = new Date("2027-01-06T10:00:00+07:00");
const LATER = new Date("2027-01-06T10:05:00+07:00");

beforeEach(() => {
  rows = new Map();
  spill.closed = false;
  newRequest(false);
  fake.answer = q => {
    if (q.table !== "pw_settings") return { data: [] };
    const [insert] = callsOf(q, "insert"), [update] = callsOf(q, "update");
    if (insert) {
      const row = insert[0] as { key: string; value: unknown; updated_at: string };
      if (rows.has(row.key)) return { data: null, error: { code: "23505", message: "duplicate" } };
      rows.set(row.key, row);
      return { data: null };
    }
    if (update) {
      const where = Object.fromEntries(callsOf(q, "eq") as [string, string][]);
      const row = rows.get(where.key);
      if (!row || row.updated_at !== where.updated_at) return { data: [] };
      rows.set(where.key, { ...row, ...(update[0] as object) });
      return { data: [{ key: where.key }] };
    }
    const [[, keys]] = callsOf(q, "in") as [[string, string[]]];
    return { data: [...rows.values()].filter(row => keys.includes(row.key)) };
  };
});

describe("the worksheet", () => {
  it("keeps each kelompok's own answers, under keys pw_settings allows", async () => {
    await savePasar(who(), { question: "01", text: "Keripik", seen: null }, NOW);
    expect((await pasarSheet(who({ id: "p2" })))?.answers["01"]?.text).toBe("Keripik");
    expect(await pasarSheet(who({ group: { id: B, number: 2, name: "Tim 2" } }))).toEqual({ group: { number: 2, name: "Tim 2" }, answers: {} });
    for (const question of PASAR_QUESTIONS) expect(pasarKey(A, question)).toMatch(/^[a-z0-9_]{2,40}$/);
    expect(new Set(PASAR_QUESTIONS).size).toBe(PASAR_QUESTIONS.length);
  });

  it("never replaces an answer the person has not seen", async () => {
    const first = await savePasar(who(), { question: "01", text: "Keripik", seen: null }, NOW);
    await expect(savePasar(who({ id: "p2" }), { question: "01", text: "Sambal", seen: null }, LATER)).rejects.toMatchObject({ status: 409 });
    const second = await savePasar(who({ id: "p2" }), { question: "01", text: "Sambal", seen: first.answers["01"]!.at }, LATER);
    expect(second.answers["01"]?.text).toBe("Sambal");
    await expect(savePasar(who(), { question: "01", text: "Keripik lagi", seen: first.answers["01"]!.at }, LATER)).rejects.toMatchObject({ status: 409 });
    expect((await pasarSheet(who()))?.answers["01"]?.text).toBe("Sambal");
  });

  it("gives CoE and people without a kelompok the guide only", async () => {
    for (const reader of [who({ department: "CoE" }), who({ group: null })]) {
      expect(await pasarSheet(reader)).toBeNull();
      await expect(savePasar(reader, { question: "01", text: "x", seen: null }, NOW)).rejects.toMatchObject({ status: 403 });
    }
    expect(rows.size).toBe(0);
  });

  it("is not found while the spill is closed, but for Panitia WAM", async () => {
    expect(await pasarAccess(who())).toEqual({ hidden: false });
    spill.closed = true;
    expect(await pasarAccess(who())).toBeNull();
    await expect(requirePasar(who())).rejects.toMatchObject({ status: 404 });
    expect(await pasarAccess(who({ roles: ["panitia"] }))).toEqual({ hidden: true });
  });

  it("refuses unknown questions and long answers", () => {
    expect(pasarSaveSchema.safeParse({ question: "99", text: "x", seen: null }).success).toBe(false);
    expect(pasarSaveSchema.safeParse({ question: "01", text: "x".repeat(601), seen: null }).success).toBe(false);
  });

  it("opens from the market and the presentation under each of their names, and from nothing else", () => {
    for (const title of ["The Pasar Loop", "The Local Loop", "AI Lab", "AI Workshop"]) expect(isPasarSession(title), title).toBe(true);
    for (const title of ["Sesi Kelompok", "Waktu Bebas dan Theme Park", "Makan siang", "BNS Bingo Thriller"]) expect(isPasarSession(title), title).toBe(false);
  });

  it("says nothing about how the work is judged", () => {
    for (const words of [idPasar, enPasar]) expect(Object.values(words).join(" ")).not.toMatch(/\bnilai|penilai|bobot|kriteria|juri|\bpoin\b|persen|%|score|scoring|judg|jury|criteri|weight|\bpoints\b/i);
  });
});
