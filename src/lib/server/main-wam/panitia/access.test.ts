import { beforeEach, describe, expect, it, vi } from "vitest";
import { defaultSettings } from "@/lib/main-wam/settings";
import type { MainWamSettings, MainWamViewer, ModuleSwitches } from "@/lib/main-wam/types";

/*
 * Who may open area C (tes wajib): the hub and Moderasi every Navigator WAM too (interns run the event on the
 * ground, owner 26 Dec 2026); the other panitia tools (K02–K08) only Panitia WAM (20 Nov 2026: Main WAM's
 * "panitia" role, from pw_event_staff; Pra WAM's panitia or admin role is not enough), BOD
 * and everyone else get "not found", on the pages and in the APIs. A tool of a module that is off (Absen) does not exist either. The data
 * readers are stubbed: only the gates are under test.
 */

let settings: MainWamSettings;
let viewer: MainWamViewer | null;

vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(`REDIRECT ${url}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));
vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "x".repeat(40) }));
vi.mock("@/lib/server/main-wam/settings", () => ({ readMainWamSettings: async () => settings }));
vi.mock("@/lib/server/main-wam/viewer", () => ({ mainWamViewer: async () => viewer, testsMainWam: async () => false }));
vi.mock("@/lib/server/pra-wam/session", () => ({ currentMember: async () => null }));
vi.mock("./common", async importOriginal => ({ ...(await importOriginal<typeof import("./common")>()), limitPerPerson: async () => undefined }));
vi.mock("./rundown", () => ({ rundownLiveData: async () => ({}), changeSession: async () => ({ changed: 1, notified: false, recipients: 0, versions: {} }), rundownHistory: async () => ({ migrated: true, history: [] }) }));
vi.mock("./attendance", () => ({ attendanceData: async () => ({ session: null }), sessionRows: async () => ({ rows: [], migrated: true }), setAttendance: async () => ({ rows: [] }) }));
vi.mock("./face-tablet", () => ({ tabletData: async () => ({ migrated: true, sessions: [], sessionId: null, rows: [], enrolled: 0, expected: 0, adhocReady: true, now: "2027-01-05T03:00:00.000Z" }), identifyFaces: async () => ({ faces: [{ kind: "tidak-dikenali" }], present: 0, total: 0 }) }));
vi.mock("./announce", () => ({ announceData: async () => ({}), listSent: async () => ({ migrated: true, sent: [] }), sendAnnouncement: async () => 3, unpinAnnouncement: async () => undefined, removeAnnouncement: async () => undefined }));
vi.mock("./moderation", () => ({ moderationData: async () => ({}), moderatePhoto: async () => undefined, waitingCounts: async () => ({ photos: 0, comments: 0 }) }));
vi.mock("./moderation-comments", () => ({ moderateCommentBy: async () => undefined }));
vi.mock("./groups", () => ({ groupsBoard: async () => ({ groups: [], people: [], migrated: true }), changeGroup: async () => ({ groups: [] }) }));
vi.mock("../admin/groups", () => ({ moveGroupMembers: async () => ({ groups: [], moved: 1, lostCoordinators: 0 }) }));
vi.mock("./summary", () => ({ bodSummary: async () => ({ migrated: true, rows: [] }), attendanceDay: async () => ({}), panitiaHome: async () => ({ attention: [], reported: 0, running: [] }) }));

vi.mock("./lapangan", () => ({ fieldBoard: async () => ({ now: "", running: [], next: null, items: [], reviews: [], sample: false, missing: [] }) }));
vi.mock("../misi/read", () => ({ missionSettings: async () => ({ leaderboardOpen: false }) }));

const ID = "00000000-0000-4000-8004-000000000010";
const person = (roles: MainWamViewer["roles"]): MainWamViewer => ({ id: "11111111-1111-4111-8111-111111111111", name: "Rani", fullName: "Rani Contoh", department: "CoE", photo: null, roles, tester: roles.includes("panitia") || roles.includes("admin"), group: null, room: null });
const allOn: ModuleSwitches = { absen: true, voting: true, silent: true, survei: true, mozaik: true, karbon: true, kuis: true, ceklis: true, misi: true, peta: true };
const withModules = (modules: Partial<ModuleSwitches> = {}) => { settings = { ...defaultSettings(), migrated: true, mode: "semua", modules: { ...allOn, ...modules } }; };
// `admin`: a viewer still carrying Pra WAM's admin role (Main WAM's roles never do, mainWamRolesOf): it opens nothing.
const PEOPLE = { peserta: person([]), panitia: person(["panitia"]), admin: person(["admin"]), bod: person(["bod"]), navigator: { ...person([]), position: "Intern Event" }, "bod-magang": { ...person(["bod"]), position: "Intern Event" } };
/** What a Navigator WAM may use; everything else in the lists below is the panitia's own. */
const FIELD = new Set(["GET lapangan", "GET moderasi", "POST moderasi", "POST moderasi komentar", "hub", "moderasi"]);

const url = "http://localhost:3100/api/wam/acara/x";
const json = (method: string, body: unknown) => new Request(url, { method, headers: { "Content-Type": "application/json", Origin: "http://localhost:3100" }, body: JSON.stringify(body) });
const params = <K extends string>(key: K) => ({ params: Promise.resolve({ [key]: ID } as Record<K, string>) });

const fieldRoute = await import("@/app/api/wam/acara/kelola/lapangan/route");
const rundownRoute = await import("@/app/api/wam/acara/kelola/rundown/[id]/route");
const historyRoute = await import("@/app/api/wam/acara/kelola/rundown/riwayat/route");
const absenRoute = await import("@/app/api/wam/acara/kelola/absen/[sesiId]/route");
const announceRoute = await import("@/app/api/wam/acara/kelola/pengumuman/route");
const announcementRoute = await import("@/app/api/wam/acara/kelola/pengumuman/[id]/route");
const moderationRoute = await import("@/app/api/wam/acara/kelola/moderasi/route");
const moderateRoute = await import("@/app/api/wam/acara/kelola/moderasi/[id]/route");
const moderateCommentRoute = await import("@/app/api/wam/acara/kelola/moderasi/komentar/[id]/route");
const faceRoute = await import("@/app/api/wam/acara/kelola/absen/wajah/route");
const groupsRoute = await import("@/app/api/wam/acara/kelola/kelompok/route");
const groupRoute = await import("@/app/api/wam/acara/kelola/kelompok/[id]/route");
const groupMoveRoute = await import("@/app/api/wam/acara/kelola/kelompok/pindah/route");
const unitFace = Array.from({ length: 128 }, (_, index) => (index === 0 ? 1 : 0));

/** Every panitia API, called as a well-formed request. */
const panitiaCalls: [string, () => Promise<Response>][] = [
  ["GET lapangan", () => fieldRoute.GET(new Request(url))],
  ["PATCH rundown", () => rundownRoute.PATCH(json("PATCH", { action: "batal", version: "2027-01-05T00:00:00+00:00", notify: false }), params("id"))],
  ["GET riwayat", () => historyRoute.GET()],
  ["GET absen", () => absenRoute.GET(new Request(url), params("sesiId"))],
  ["POST absen", () => absenRoute.POST(json("POST", { employeeId: ID, present: true }), params("sesiId"))],
  ["POST absen wajah (tablet)", () => faceRoute.POST(json("POST", { sessionId: ID, faces: [{ embedding: unitFace }] }))],
  ["GET pengumuman", () => announceRoute.GET()],
  ["POST pengumuman", () => announceRoute.POST(json("POST", { title: "Kumpul", audience: { type: "semua" } }))],
  ["PATCH pengumuman", () => announcementRoute.PATCH(json("PATCH", { pinnedUntil: null }), params("id"))],
  ["DELETE pengumuman", () => announcementRoute.DELETE(new Request(url, { method: "DELETE", headers: { Origin: "http://localhost:3100" } }), params("id"))],
  ["GET moderasi", () => moderationRoute.GET()],
  ["POST moderasi", () => moderateRoute.POST(json("POST", { action: "tampilkan", from: "tampil" }), params("id"))],
  ["POST moderasi komentar", () => moderateCommentRoute.POST(json("POST", { action: "tampilkan", from: "tampil" }), params("id"))],
  ["GET kelompok", () => groupsRoute.GET()],
  ["POST kelompok pindah", () => groupMoveRoute.POST(json("POST", { moves: [{ employeeId: ID, toGroupId: ID }] }))],
  ["PATCH kelompok", () => groupRoute.PATCH(json("PATCH", { coordinatorId: null }), params("id"))],
];

beforeEach(() => { withModules(); viewer = null; });

describe("area C's APIs", () => {
  it("answer 401 without a session", async () => {
    for (const [name, call] of panitiaCalls) expect((await call()).status, name).toBe(401);
  });

  it("do not exist for peserta, BOD and Pra WAM's admin role (panitia tools), and work for Panitia WAM", async () => {
    for (const who of ["peserta", "bod", "admin"] as const) {
      viewer = PEOPLE[who];
      for (const [name, call] of panitiaCalls) expect((await call()).status, `${who} ${name}`).toBe(404);
    }
    viewer = PEOPLE.panitia;
    for (const [name, call] of panitiaCalls) expect((await call()).status, `panitia ${name}`).toBe(200);
  });

  it("give a Navigator WAM Lapangan and Moderasi, and not the panitia's own tools", async () => {
    viewer = PEOPLE.navigator;
    for (const [name, call] of panitiaCalls) expect((await call()).status, `navigator ${name}`).toBe(FIELD.has(name) ? 200 : 404);
    viewer = PEOPLE["bod-magang"];
    for (const [name, call] of panitiaCalls) expect((await call()).status, `bod ${name}`).toBe(404);
  });

  it("Absen manual does not exist while module Absen QR is off", async () => {
    viewer = PEOPLE.panitia;
    withModules({ absen: false });
    expect((await faceRoute.POST(json("POST", { sessionId: ID, faces: [{ embedding: unitFace }] }))).status).toBe(404);
    expect((await absenRoute.GET(new Request(url), params("sesiId"))).status).toBe(404);
    expect((await absenRoute.POST(json("POST", { employeeId: ID, present: true }), params("sesiId"))).status).toBe(404);
  });

  it("refuse a write from another site, and a body it does not know", async () => {
    viewer = PEOPLE.panitia;
    const foreign = new Request(url, { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://example.invalid" }, body: JSON.stringify({ title: "Kumpul", audience: { type: "semua" } }) });
    expect((await announceRoute.POST(foreign)).status).toBe(403);
    expect((await rundownRoute.PATCH(json("PATCH", { action: "hapus" }), params("id"))).status).toBe(422);
    expect((await moderateRoute.POST(json("POST", { action: "blokir", from: "tampil" }), params("id"))).status).toBe(422);
  });

  it("Kelompok takes a move of people by id or a koordinator, from this site only", async () => {
    viewer = PEOPLE.panitia;
    const foreign = new Request(url, { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://example.invalid" }, body: JSON.stringify({ moves: [{ employeeId: ID, toGroupId: ID }] }) });
    expect((await groupMoveRoute.POST(foreign)).status).toBe(403);
    expect((await groupMoveRoute.POST(json("POST", { moves: [] }))).status).toBe(422);
    expect((await groupMoveRoute.POST(json("POST", { moves: [{ employeeId: "bukan-id", toGroupId: ID }] }))).status).toBe(422);
    expect((await groupMoveRoute.POST(json("POST", { moves: [{ employeeId: ID, toGroupId: ID }, { employeeId: ID, toGroupId: ID }] }))).status).toBe(422);
    expect((await groupRoute.PATCH(json("PATCH", {}), params("id"))).status).toBe(422);
    expect((await groupRoute.PATCH(json("PATCH", { name: "x".repeat(41) }), params("id"))).status).toBe(422);
    expect((await groupRoute.PATCH(json("PATCH", { coordinatorId: "bukan-id" }), params("id"))).status).toBe(422);
    expect((await groupRoute.PATCH(json("PATCH", { coordinatorId: null }), params("id"))).status).toBe(200);
    expect((await groupRoute.PATCH(json("PATCH", { name: "Arjuno" }), { params: Promise.resolve({ id: "bukan-id" }) })).status).toBe(404);
  });

  it("Absen mode tablet takes only numbers: another site, a picture, a wrong size or too many faces are refused", async () => {
    viewer = PEOPLE.panitia;
    const body = { sessionId: ID, faces: [{ embedding: unitFace }] };
    const foreign = new Request(url, { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://example.invalid" }, body: JSON.stringify(body) });
    expect((await faceRoute.POST(foreign)).status).toBe(403);
    expect((await faceRoute.POST(json("POST", { ...body, image: "data:image/jpeg;base64,/9j/4AAQ" }))).status).toBe(422);
    expect((await faceRoute.POST(json("POST", { sessionId: ID, faces: [{ embedding: [1, 0, 0] }] }))).status).toBe(422);
    expect((await faceRoute.POST(json("POST", { sessionId: ID, faces: Array(7).fill({ embedding: unitFace }) }))).status).toBe(422);
    expect((await faceRoute.POST(json("POST", { sessionId: ID, faces: [{ embedding: unitFace }], pad: "x".repeat(50_000) }))).status).toBe(413);
    const text = new Request(url, { method: "POST", headers: { "Content-Type": "text/plain", Origin: "http://localhost:3100" }, body: "x" });
    expect((await faceRoute.POST(text)).status).toBe(415);
  });
});

describe("area C's pages", () => {
  const search = (values: Record<string, string> = {}) => ({ searchParams: Promise.resolve(values) });
  const pages = {
    hub: async () => (await import("@/app/wam/acara/(app)/kelola/page")).default(),
    rundown: async () => (await import("@/app/wam/acara/(app)/kelola/rundown/page")).default(search()),
    absen: async () => (await import("@/app/wam/acara/(app)/kelola/absen/page")).default(search()),
    tablet: async () => (await import("@/app/wam/acara/(app)/kelola/absen/tablet/page")).default(search()),
    pengumuman: async () => (await import("@/app/wam/acara/(app)/kelola/pengumuman/page")).default(),
    moderasi: async () => (await import("@/app/wam/acara/(app)/kelola/moderasi/page")).default(search()),
    kelompok: async () => (await import("@/app/wam/acara/(app)/kelola/kelompok/page")).default(),
  };
  const outcome = (promise: Promise<unknown>) => promise.then(() => "OK", (error: Error) => error.message);

  it("send someone not signed in to sign in, coming back", async () => {
    expect(await outcome(pages.rundown())).toMatch(/^REDIRECT .*masuk/);
  });

  it("panitia tools: not found for peserta, BOD and Pra WAM's admin role, open for Panitia WAM", async () => {
    for (const [name, page] of Object.entries(pages)) {
      viewer = PEOPLE.peserta;
      expect(await outcome(page()), `peserta ${name}`).toBe("NOT_FOUND");
      viewer = PEOPLE.bod;
      expect(await outcome(page()), `bod ${name}`).toBe("NOT_FOUND");
      viewer = PEOPLE.panitia;
      expect(await outcome(page()), `panitia ${name}`).toBe("OK");
      viewer = PEOPLE.admin;
      expect(await outcome(page()), `admin ${name}`).toBe("NOT_FOUND");
      viewer = PEOPLE.navigator;
      expect(await outcome(page()), `navigator ${name}`).toBe(FIELD.has(name) ? "OK" : "NOT_FOUND");
    }
  });

  it("Absen sesi and Absen mode tablet are not found while Absen QR is off", async () => {
    withModules({ absen: false });
    viewer = PEOPLE.panitia;
    expect(await outcome(pages.absen())).toBe("NOT_FOUND");
    expect(await outcome(pages.tablet())).toBe("NOT_FOUND");
  });
});
