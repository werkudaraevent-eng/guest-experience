import { beforeEach, describe, expect, it, vi } from "vitest";
import { WELCOME_TEXT } from "@/lib/main-wam/kiriman";
import { mainWamPath } from "@/lib/routes";
import type { NoteInput } from "./notes";
import { callsOf, fake, newRequest, type Query } from "./fake-db.test-helper";

/*
 * Kiriman spesial on the server, with the Kartu selamat datang di kamar (28 Dec 2026): who receives it (interns only
 * when Admin says so), the name on each phone, the card folded again after a test, and the two older kiriman before
 * migration 202612280040.
 */

const sent: NoteInput[] = [];
vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("./admin/common", async () => {
  const { fakeClient } = await import("./fake-db.test-helper");
  const { ServiceError } = await import("../config");
  return { db: fakeClient, adminWaiting: () => new ServiceError(503, "menunggu") };
});
vi.mock("./notes", () => ({
  mainWamAudience: async () => ["guest", "intern"],
  sendMainWamNoteDetailed: async (input: NoteInput) => { sent.push(input); return { id: "n", audience: "", count: (input.to as { people: string[] }).people.length, delivery: null }; },
}));
vi.mock("./people", () => ({
  mainWamEventPeople: async () => ({ accounts: new Set(["guest", "intern"]), panitia: new Set() }),
  mainWamPeople: async () => new Map([["guest", { name: "Rani", fullName: "Rani Contoh" }], ["intern", { name: "Tio", fullName: "Tio Contoh" }]]),
}));
vi.mock("./settings", () => ({ testerIds: async () => new Set(["guest"]) }));
vi.mock("./wrapped", () => ({ wrappedVideoAdmin: async () => null }));

const base = { audience: "semua", send_at: null, card_until: null, sent_at: null, sent_count: 0, test_sent_at: null };
let sends: Record<string, unknown>[] = [];
let recipients: Record<string, unknown>[] = [];
let migrated = true;

function answer(q: Query) {
  const columns = String(callsOf(q, "select")[0]?.[0] ?? "");
  const write = callsOf(q, "update")[0] ?? callsOf(q, "insert")[0];
  if (q.table === "employees") return { data: [{ id: "guest", position: "Designer" }, { id: "intern", position: "Intern Finance" }] };
  if (q.table === "mw_special_recipients") return { data: write ? [] : recipients };
  if (q.table === "mw_special_sends") {
    if (!migrated && columns.includes("interns")) return { error: { code: "42703", message: "column mw_special_sends.card does not exist" } };
    if (callsOf(q, "lte").length) return { data: [] };
    const kind = callsOf(q, "eq").find(call => call[0] === "kind")?.[1];
    return { data: kind ? sends.filter(row => row.kind === kind) : sends };
  }
  return { data: [] };
}
const writes = (table: string, name: string) => fake.queries.filter(q => q.table === table).flatMap(q => callsOf(q, name));

const { awardNightInfo, loadKiriman, saveKiriman, welcomeText } = await import("./kiriman");

beforeEach(() => {
  newRequest(false);
  fake.answer = answer;
  sent.length = 0; recipients = []; migrated = true;
  sends = [
    { ...base, kind: "kamar", title: "{nama}, selamat datang di kamarmu", body: "Ada kartu kecil.", card: {}, interns: false },
    { ...base, kind: "undangan", title: "Undanganmu sudah tiba", body: "Buka amplopmu.", card: {}, interns: true },
  ];
});

describe("Kartu selamat datang di kamar (server)", () => {
  it("goes to the guests, with interns only when Admin says so; the invitation never goes to interns", async () => {
    await saveKiriman({ action: "kirim", kind: "kamar" }, null);
    sends[0].interns = true;
    await saveKiriman({ action: "kirim", kind: "kamar" }, null);
    await saveKiriman({ action: "kirim", kind: "undangan" }, null);
    // Undangan is kind "lain" (the bell only), but as a kiriman spesial it rings the phone.
    expect(sent.at(-1)).toMatchObject({ kind: "lain", special: true });
    expect(sent.map(note => (note.to as { people: string[] }).people)).toEqual([["guest"], ["guest", "intern"], ["guest"]]);
  });

  it("says the name on each phone, and the bell's one row reads without it; the phone rings (kind kamar)", async () => {
    await saveKiriman({ action: "kirim", kind: "kamar" }, null);
    expect(sent[0]).toMatchObject({ kind: "kamar", title: "Selamat datang di kamarmu", link: mainWamPath.roomWelcome });
    expect(sent[0].pushTextFor?.("guest")).toEqual({ title: "Rani, selamat datang di kamarmu", body: "Ada kartu kecil." });
    expect(sent[0].pushTextFor?.("unknown").title).toBe("Selamat datang di kamarmu");
  });

  it("comes folded again for a tester who opened the test", async () => {
    recipients = [{ employee_id: "guest", seq: 1, test: true }];
    await saveKiriman({ action: "uji", kind: "kamar" }, null);
    await saveKiriman({ action: "kirim", kind: "kamar" }, null);
    expect(writes("mw_special_recipients", "update")).toEqual([[{ opened_at: null }], [{ test: false, opened_at: null }]]);
  });

  it("saves the card's words, and leaves the other kiriman's row without them", async () => {
    const input = { action: "simpan", title: "T", body: "B", audience: "semua", sendAt: null, cardUntil: null, card: { ...WELCOME_TEXT, snack: "Ada buah." }, interns: true } as const;
    await saveKiriman({ ...input, kind: "kamar" }, null);
    await saveKiriman({ ...input, kind: "undangan" }, null);
    const [first, second] = writes("mw_special_sends", "update").map(call => call[0] as Record<string, unknown>);
    expect(first).toMatchObject({ card: { snack: "Ada buah." }, interns: true });
    expect(second).not.toHaveProperty("card");
    sends[0] = { ...sends[0], card: { snack: "Ada buah." } };
    expect(await welcomeText()).toEqual({ ...WELCOME_TEXT, snack: "Ada buah." });
  });

  it("before migration 202612280040 the older kiriman still load and send, and the card waits", async () => {
    migrated = false;
    sends = [{ ...base, kind: "undangan", title: "Undanganmu sudah tiba", body: "Buka amplopmu." }];
    const data = await loadKiriman();
    expect(data.migrated).toBe(true);
    expect(data.sends.map(send => [send.kind, send.waiting ?? false])).toEqual([["kamar", true], ["undangan", false], ["wrapped", true]]);
    await saveKiriman({ action: "kirim", kind: "undangan" }, null);
    expect(sent).toHaveLength(1);
    await expect(saveKiriman({ action: "kirim", kind: "kamar" }, null)).rejects.toMatchObject({ status: 409 });
    await expect(saveKiriman({ action: "uji", kind: "kamar" }, null)).rejects.toMatchObject({ status: 503 });
  });
});

describe("the evening the invitation tells about", () => {
  const evening = (title: string) => ({ id: title, title, starts_at: "2027-01-07T11:00:00Z", ends_at: null, place: "Ballroom", dresscode: "" });
  it("is the awarding evening under either name, not the free time before it that names it too", async () => {
    for (const title of ["Wastra Couture Awarding Night", "Award Night"]) {
      const free = { ...evening(`Waktu bebas dan persiapan ${title}`), starts_at: "2027-01-07T07:00:00Z" };
      fake.answer = () => ({ data: [free, evening(title)] });
      expect(await awardNightInfo(), title).toMatchObject({ sessionId: title, startsAt: "2027-01-07T11:00:00Z" });
    }
  });
});
