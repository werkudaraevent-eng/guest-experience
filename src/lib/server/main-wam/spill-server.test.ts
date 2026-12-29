import { execFileSync } from "node:child_process";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { spillTexts } from "@/lib/main-wam/spill";
import type { MainWamContext } from "./gate";
import { fake, newRequest, type Query } from "./fake-db.test-helper";

/*
 * Spill Gelar Karya on the server: while it is closed, the readers behind Agenda, Detail sesi, Beranda, Moxy, Panduan and
 * Vote give the short text, Admin's reader gives the full one, and opening it moves the word open phones ask for.
 */

vi.mock("server-only", () => ({}));
vi.mock("react", async original => (await import("./fake-db.test-helper")).reactMock(original as () => Promise<typeof import("react")>));
vi.mock("../supabase/admin", async () => (await import("./fake-db.test-helper")).supabaseMock());
vi.mock("../pra-wam/events", () => ({ listEvents: async () => ({ events: [], migrated: true }) }));
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "x");

const read = await import("./read");
const { voteForMe } = await import("./vote");
const { scheduleVersion } = await import("./peserta/version");

const KARYA = "11111111-1111-4111-8111-111111111111", BEBAS = "22222222-2222-4222-8222-222222222222";
const rows = [
  { id: BEBAS, kind: "sesi", status: "terbit", title: "Waktu Bebas dan Theme Park", description: "Bermain, lalu siapkan Gelar Karya.", starts_at: "2027-01-06T02:30:00Z" },
  { id: KARYA, kind: "sesi", status: "terbit", title: "Gelar Karya", description: "Tiap kelompok memaparkan karya.", starts_at: "2027-01-06T07:00:00Z" },
];
const spill = { texts: spillTexts(rows.map(row => ({ id: row.id, title: row.title, description: row.description, startsAt: row.starts_at }))) };
const guide = { id: "g", slug: "aturan-game", title: "Game", published: true, body: "Karaoke Battle: tampil.\n\nGelar Karya: tiap kelompok memaparkan karya." };
let closed = true;
let vote = "menunggu";

function answer(q: Query) {
  switch (q.table) {
    case "mw_settings": return { data: [{ mode: "semua", module_config: closed ? { spill } : {} }] };
    case "mw_sessions": return { data: rows };
    case "mw_guides": return { data: [guide] };
    case "mw_vote_sessions": return { data: [{ id: "v1", title: "Gelar Karya", description: "", duration_min: 5, status: vote, opens_at: null, closes_at: null }] };
    default: return { data: [] };
  }
}
const context = { viewer: { id: "p1", roles: ["peserta"], position: "Staff", group: null }, settings: { migrated: true } } as unknown as MainWamContext;
beforeEach(() => { newRequest(); fake.answer = answer; closed = true; vote = "menunggu"; });

describe("while the spill is closed", () => {
  it("no participant reader names Gelar Karya; Admin's does", async () => {
    const shown = [(await read.shownSessions()).data, await read.sessionById(KARYA), (await read.listGuides()).data, await read.guideBySlug("aturan-game")];
    expect(shown[0]).toHaveLength(2);
    expect(JSON.stringify(shown)).not.toMatch(/karya/i);
    expect((await read.allSessionsReal()).data[1].title).toBe("Gelar Karya");
    expect((await read.listGuides(true)).data[0].body).toBe(guide.body);
  });

  it("the waiting vote stays out of sight, an opened one does not", async () => {
    expect((await voteForMe(context, new Date())).vote).toBeNull();
    newRequest(); vote = "dibuka";
    expect((await voteForMe(context, new Date())).vote?.title).toBe("Gelar Karya");
  });
});

it("opening it shows the full text and moves the word of open phones", async () => {
  const before = await scheduleVersion();
  newRequest(); closed = false;
  expect(await scheduleVersion()).not.toBe(before);
  expect((await read.sessionById(KARYA))?.description).toBe("Tiap kelompok memaparkan karya.");
  expect((await read.guideBySlug("aturan-game"))?.body).toBe(guide.body);
  expect((await voteForMe(context, new Date())).vote?.title).toBe("Gelar Karya");
});

it("never tells a phone it has the new screen while the page beside it is still drawn with the kept settings", async () => {
  const before = await scheduleVersion();
  newRequest(undefined, { soon: true }); closed = false;
  expect(await scheduleVersion()).toBe(before);
  expect((await read.sessionById(KARYA))?.description).not.toBe("Tiap kelompok memaparkan karya.");
});

describe("what the phones keep for a few minutes (Saya and below) also moves the word", () => {
  let row: Record<string, unknown>, members: string[], open: boolean, down: string;
  const word = async () => { newRequest(); return scheduleVersion(); };
  beforeEach(() => {
    row = { mode: "semua", module_config: {}, modules: {}, groups_published_at: "2026-12-01T00:00:00Z" }; members = ["p1"]; open = false; down = "";
    fake.answer = q => {
      if (q.table === down) return { data: null, error: { code: "XX000", message: "timeout" } };
      if (q.table === "mw_settings") return { data: [row] };
      if (q.table === "mw_groups") return { data: [{ id: "g1", number: 1, name: "Satu", mw_group_members: members.map(employee_id => ({ employee_id, coordinator: false })) }] };
      if (q.table === "mw_mission_settings") return { data: [{ leaderboard_open: open }] };
      return { data: [] };
    };
  });

  it("a module, the room numbers, a kelompok's people and the ranking do; the TV links and a second look do not", async () => {
    const words = [await word()];
    expect(await word()).toBe(words[0]);
    row = { ...row, module_config: { layar: { versi: 4 } } };
    expect(await word()).toBe(words[0]);
    row = { ...row, modules: { mozaik: true } }; words.push(await word());
    row = { ...row, module_config: { nomorKamar: true } }; words.push(await word());
    members = ["p1", "p2"]; words.push(await word());
    open = true; words.push(await word());
    expect(new Set(words).size).toBe(words.length);
  });

  it.each(["mw_settings", "mw_groups", "mw_mission_settings"])("a failed read of %s is an error, never a change that makes every phone reload", async table => {
    down = table;
    await expect(word()).rejects.toBeTruthy();
  });
});

it("nothing new reads the rundown past the spill: a file that needs session texts goes through read.ts", () => {
  const files = execFileSync("grep", ["-rlE", "from\\(\"mw_sessions\"\\)", "src", "--include=*.ts", "--include=*.tsx"], { encoding: "utf8" })
    .trim().split("\n").filter(file => !file.includes(".test.")).map(file => file.replace("src/lib/server/main-wam/", "")).sort();
  expect(files).toEqual([
    "absen-dadakan.ts", // only absen dadakan: its names, typed by the committee, are not in the rundown
    "admin/ceklis.ts", "admin/readiness.ts", "admin/sessions.ts", "admin/trips.ts", // Admin
    "kiriman.ts", // only the Award Night session
    "kuis/agenda.ts", // Admin
    "modul/absen.ts", // by a session's QR
    "panitia/rundown.ts", // Rundown live, its notes use the short text
    "peserta/version.ts", "read.ts", "settings.ts",
  ]);
});
