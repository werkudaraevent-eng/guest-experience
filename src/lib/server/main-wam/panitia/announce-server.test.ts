import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MainWamContext } from "../gate";

/*
 * Kirim pengumuman on the server (KONTRAK §9 #45): the people the form lists (who has a phone on),
 * what a send hands back, and "Kirim tes ke saya" (the panitia's own phones only). The database,
 * the people, the note sender and the push sender are stand-ins.
 */

vi.mock("server-only", () => ({}));
const people = new Map([
  ["a", { id: "a", name: "Adit", fullName: "Adit A", department: " CoE ", photo: "/p/a.jpg", active: true }],
  ["b", { id: "b", name: "Bima", fullName: "Bima B", department: "Finance", photo: undefined, active: true }],
  ["c", { id: "c", name: "Citra", fullName: "Citra C", department: "CoE", photo: null, active: true }],
]);
const sendDetailed = vi.fn();
const sendPush = vi.fn();
const peopleWithPhone = vi.fn(async (ids: string[]) => new Set(ids.filter(id => id !== "b")));
let keys: string | null = "public-key";

vi.mock("./common", async importOriginal => ({ ...(await importOriginal<typeof import("./common")>()), db: () => ({ from: () => { throw new Error("no database here"); } }) }));
vi.mock("../people", () => ({ mainWamPeople: async () => people, mainWamEventPeople: async () => ({ accounts: ["a", "b", "c"], bod: new Set(["c"]), panitia: new Set(["a"]) }) }));
vi.mock("../notes", () => ({ mainWamAudience: async () => ["a", "b", "c"], sendMainWamNoteDetailed: (...args: unknown[]) => sendDetailed(...args) }));
vi.mock("../../pra-wam/push", () => ({ peopleWithPhone: (ids: string[]) => peopleWithPhone(ids), pushPublicKey: () => keys, sendPush: (...args: unknown[]) => sendPush(...args) }));
vi.mock("./rundown", () => ({ waitingUpdate: () => new Error("waiting") }));
vi.mock("../demo", () => ({ demoOn: async () => false }));

const { sendAnnouncement, sendAnnouncementTest } = await import("./announce");
const context = { viewer: { id: "p1", name: "Dimas", demo: undefined }, settings: { migrated: true } } as unknown as MainWamContext;

beforeEach(() => { sendDetailed.mockReset(); sendPush.mockReset(); keys = "public-key"; });

describe("the people Pilih orang lists", () => {
  it("is everyone Main WAM is on for, with their department, role and whether a phone is on", async () => {
    // pw_announcements is read for the sent list: the stand-in database has none.
    vi.doMock("./common", async importOriginal => ({ ...(await importOriginal<typeof import("./common")>()), db: () => ({ from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [], error: null }) }) }) }) }) }) }));
    vi.resetModules();
    const fresh = await import("./announce");
    const data = await fresh.announceData(context);
    expect(data.people).toEqual([
      { id: "a", name: "Adit", department: "CoE", bod: false, panitia: true, photo: "/p/a.jpg", phone: true },
      { id: "b", name: "Bima", department: "Finance", bod: false, panitia: false, photo: null, phone: false },
      { id: "c", name: "Citra", department: "CoE", bod: true, panitia: false, photo: null, phone: true },
    ]);
    expect(data.me).toBe("Dimas");
    expect(data.counts).toMatchObject({ semua: 3, panitia: 1 });
  });
});

describe("sendAnnouncement", () => {
  it("waits for the phones and hands back what it reached", async () => {
    sendDetailed.mockResolvedValue({ id: "n1", audience: "2 orang pilihan", count: 2, delivery: { sent: 1, failed: 0, removed: 0, people: 2, withoutPhone: ["b"], ready: true, dropped: 0 } });
    const answer = await sendAnnouncement(context, { title: "Kumpul", body: "", audience: { type: "orang", ids: ["a", "b"] }, pinnedUntil: null });
    expect(sendDetailed).toHaveBeenCalledWith(expect.objectContaining({ kind: "pengumuman", awaitPush: true, to: { audience: { type: "orang", ids: ["a", "b"] } }, by: "p1" }));
    expect(answer.delivery?.withoutPhone).toEqual(["b"]);
  });

  it("refuses a pin that is in the past or longer than two days, before sending anything", async () => {
    const now = new Date("2027-01-05T03:00:00Z");
    await expect(sendAnnouncement(context, { title: "Kumpul", body: "", audience: { type: "semua" }, pinnedUntil: "2027-01-05T02:00:00Z" }, now)).rejects.toMatchObject({ status: 422 });
    await expect(sendAnnouncement(context, { title: "Kumpul", body: "", audience: { type: "semua" }, pinnedUntil: "2027-01-08T03:00:00Z" }, now)).rejects.toMatchObject({ status: 422 });
    expect(sendDetailed).not.toHaveBeenCalled();
  });
});

describe("sendAnnouncementTest: Kirim tes ke saya", () => {
  it("sends the typed words to the panitia's own phones only, never to the bell", async () => {
    sendPush.mockResolvedValue({ sent: 1, failed: 0, removed: 0, phones: 1, people: 1, withoutPhone: [], skipped: 0, ready: true });
    expect(await sendAnnouncementTest(context, { title: "Kumpul di pos", body: "Bawa botol." })).toEqual({ sent: 1, failed: 0, phones: 1 });
    expect(sendPush).toHaveBeenCalledWith(["p1"], expect.objectContaining({ title: "Kumpul di pos", body: "Bawa botol.", tag: "tes-pengumuman", kind: "tes" }), "pengumuman", expect.any(Date), { ttl: 600, urgency: "high" });
    expect(sendDetailed).not.toHaveBeenCalled();
  });

  it("says plainly when the panitia has no phone on yet, or the server has no keys", async () => {
    sendPush.mockResolvedValue({ sent: 0, failed: 0, removed: 0, phones: 0, people: 0, withoutPhone: ["p1"], skipped: 0, ready: true });
    await expect(sendAnnouncementTest(context, { title: "Kumpul", body: "" })).rejects.toMatchObject({ status: 404 });
    keys = null;
    await expect(sendAnnouncementTest(context, { title: "Kumpul", body: "" })).rejects.toMatchObject({ status: 503 });
  });
});
