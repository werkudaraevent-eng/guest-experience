import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MainWamContext } from "../gate";

/*
 * Navigator WAM (23 Dec 2026): their Momen photo is kept and shows for everyone like any other, but earns no points
 * (scheduleMomenPoints is never asked). A participant's photo still is. No database: the storage and the table are stubs.
 */

const points = vi.hoisted(() => ({ calls: [] as { employeeId: string; photo: { id: string; caption: string | null } }[] }));
vi.mock("../poin", () => ({
  scheduleMomenPoints: (employeeId: string, photo: { id: string; caption: string | null }) => { points.calls.push({ employeeId, photo }); },
  revokePhotoPoints: vi.fn(),
}));
const inserted: Record<string, unknown>[] = [];
vi.mock("../../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: () => ({
      insert: (row: Record<string, unknown>) => { inserted.push(row); return { select: () => ({ single: async () => ({ data: { id: row.id, visible_at: "2027-01-05T08:20:05Z" }, error: null }) }) }; },
    }),
  }),
}));
vi.mock("../read", () => ({ allSessions: async () => ({ data: [], migrated: true }) }));
vi.mock("../misi/deteksi", () => ({ scheduleAfterMomenSaved: () => undefined }));
vi.mock("./feed", () => ({ photoRecord: async () => null, personLimit: async () => undefined }));
vi.mock("./storage", () => ({
  storageReady: () => true,
  photoIdFor: (owner: string, clientId: string) => `${owner}-${clientId}`,
  tokenMatches: () => true,
  checkUploaded: async () => undefined,
  keepUploaded: async (id: string) => ({ besar: `main-wam/momen/${id}.jpg`, kecil: `main-wam/momen/${id}-kecil.jpg`, ubin: `main-wam/momen/${id}-ubin.jpg` }),
  removeUploads: async () => undefined,
  removePhotoFiles: async () => undefined,
}));

const upload = await import("./upload");

const context = (position: string): MainWamContext => ({
  viewer: { id: "p1", name: "Rani", fullName: "Rani Contoh", department: "CoE", position, photo: null, roles: [], tester: false, group: null, room: null },
  settings: { modules: {} } as MainWamContext["settings"],
});
const photo = { clientId: "22222222-2222-4222-8222-222222222222", sessionId: null, takenAt: new Date().toISOString(), width: 1280, height: 1600, size: 400_000, thumbSize: 40_000, tileSize: 9_000, token: "t", caption: "Terima kasih" };

beforeEach(() => { points.calls = []; inserted.length = 0; });

describe("a Momen photo's points", () => {
  it("a Navigator's photo is kept for everyone and earns no points", async () => {
    const done = await upload.confirmUpload(context("Intern"), photo);
    expect(done.id).toBe(`p1-${photo.clientId}`);
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({ owner_id: "p1", audience: "semua" });
    expect(points.calls).toEqual([]);
  });

  it("a participant's photo earns its points as before", async () => {
    await upload.confirmUpload(context("Creative Designer"), photo);
    expect(points.calls).toEqual([{ employeeId: "p1", photo: { id: `p1-${photo.clientId}`, caption: "Terima kasih", cardText: null, gallery: false } }]);
  });
});
